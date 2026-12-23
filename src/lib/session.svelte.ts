/**
 * Who is signed in. The access token lives in memory only (never in storage a script could read later); the
 * refresh token is an httpOnly cookie on this site's /api/auth path, set by the API through the proxy. A page
 * load restores the session with one refresh; refreshes are single-flight, so ten requests that meet a 401 at
 * once cause one refresh, not ten.
 */
import { ApiError, problemFrom, retryAfter, type Problem } from '$lib/problem'
import { status } from '$lib/status.svelte'
import type { components } from '$lib/api/schema'

type Me = components['schemas']['Me']
type SessionBody = components['schemas']['SessionBody']
export type Role = Me['role']

/** How the session ended: the person signed out (here or in another tab), or the API no longer accepts it. */
type Ending = 'signed_out' | 'lost'

const state = $state({ user: null as Me | null, ready: false, ended: null as Ending | null })
let access: string | null = null
let expiresAt = 0
let timer: ReturnType<typeof setTimeout> | undefined
let refreshing: Promise<boolean> | null = null
/** Counts sign-ins and sign-outs, so an answer that belongs to the session before is not taken over. */
let epoch = 0
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms))

/** Tells the other tabs who is signed in: they share the cookie, so they share the session. */
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('makhzan-session')
if (channel) {
  channel.onmessage = (event: MessageEvent<{ user: number | null }>) => {
    if (!state.user || event.data.user === state.user.id) return
    // Signed out over there, or somebody else signed in: this tab must not go on as the person before.
    if (event.data.user === null) forget('signed_out')
    else location.reload()
  }
}

export const token = () => access

function adopt(body: SessionBody) {
  if (state.user && state.user.id !== body.user.id) {
    // The cookie belongs to somebody else by now. Start over instead of mixing two people on one page.
    location.reload()
    return
  }
  access = body.accessToken
  expiresAt = Date.parse(body.expiresAt)
  state.user = body.user
  state.ended = null
  // Refresh a minute before the token ends, so a person mid-task never meets a 401.
  refreshIn(Math.max(10_000, expiresAt - Date.now() - 60_000))
}

function refreshIn(ms: number) {
  clearTimeout(timer)
  timer = setTimeout(() => void refresh(), ms)
}

function forget(ended: Ending) {
  epoch++
  access = null
  expiresAt = 0
  if (state.user) state.ended = ended
  state.user = null
  clearTimeout(timer)
}

async function post(path: string, body?: unknown): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(path, {
      method: 'POST',
      credentials: 'same-origin',
      headers: body === undefined ? {} : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    if (response.status === 503 && attempt < 40 && (await problemFrom(response)).code === 'warming_up') {
      const seconds = retryAfter(response, 10, 60)
      status.warming = seconds
      await sleep(seconds * 1000)
      continue
    }
    status.warming = 0
    return response
  }
}

/**
 * Resolves when the refresh in flight (if any) is over. A page load restores the session while its data loads
 * start; they wait for it here instead of going out without a token and meeting a 401.
 */
export const settled = (): Promise<unknown> =>
  state.ready ? (refreshing ?? Promise.resolve()) : session.restore().catch(() => {})

/** The last refresh failed because nobody answered, which says nothing about the session. */
let unreachable: Problem | null = null

/**
 * Exchanges the refresh cookie for a new access token. False when there is no session, and also when the API
 * could not say: then the person stays signed in and it is tried again, because a restart of the API or a
 * tunnel must not throw anybody out.
 */
export function refresh(): Promise<boolean> {
  refreshing ??= (async () => {
    const started = epoch
    try {
      const response = await post('/api/auth/refresh')
      if (response.ok) {
        const body = (await response.json()) as SessionBody
        if (started !== epoch) return access !== null
        unreachable = null
        adopt(body)
        return true
      }
      if (response.status === 401 || response.status === 403) {
        await response.body?.cancel().catch(() => {})
        unreachable = null
        if (started === epoch) forget('lost')
        return false
      }
      unreachable = await problemFrom(response)
    } catch {
      unreachable = { status: 503, code: 'api_unreachable' }
    } finally {
      refreshing = null
    }
    if (state.user) refreshIn(15_000)
    return false
  })()
  return refreshing
}

async function signedIn(response: Response) {
  if (!response.ok) throw new ApiError(await problemFrom(response))
  const body = (await response.json()) as SessionBody
  epoch++
  state.user = null
  adopt(body)
  state.ready = true
  channel?.postMessage({ user: body.user.id })
}

export const session = {
  get user() {
    return state.user
  },
  get ready() {
    return state.ready
  },
  /** Set when a session that was there has ended; the shells lead to the sign-in page. */
  get ended() {
    return state.ended
  },
  /**
   * True when someone is signed in after this; asks the API once per page load. Throws when the API cannot be
   * reached, because then nobody knows.
   */
  async restore(): Promise<boolean> {
    if (!state.ready) {
      if (!(await refresh()) && unreachable) throw new ApiError(unreachable)
      state.ready = true
    }
    return state.user !== null
  },
  async signIn(email: string, password: string) {
    await signedIn(await post('/api/auth/login', { email, password }))
  },
  async demo(role: Role) {
    await signedIn(await post('/api/auth/demo', { role }))
  },
  /** Throws when the API did not hear it: the cookie would still be good, so nothing may look signed out. */
  async signOut() {
    // A refresh that is still running would set a new cookie after this one is gone.
    await refreshing
    const response = await post('/api/auth/logout')
    if (!response.ok && response.status !== 401) throw new ApiError(await problemFrom(response))
    await response.body?.cancel().catch(() => {})
    forget('signed_out')
    channel?.postMessage({ user: null })
  },
  can(...roles: Role[]) {
    return state.user !== null && roles.includes(state.user.role)
  },
}
