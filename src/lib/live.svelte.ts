/**
 * The live stream. Vercel functions do not hold long streams, so the browser opens the API's stream straight
 * (PUBLIC_API_URL) with a ticket that lives a minute, asked for through the same-origin /api path. When the
 * stream drops it gets a new ticket and comes back with exponential backoff (1 s to 30 s, with jitter), asking
 * for what it missed after the last event id. After a reconnect, or when the API says the gap was too long
 * (reset), the open page fetches its data again.
 */
import { invalidate } from '$app/navigation'
import { env } from '$env/dynamic/public'
import { backoff } from '$lib/backoff'
import { api, data, type Schemas } from '$lib/api/client'

export type Change = Schemas['Event']
type Listener = (change: Change) => void

const state = $state({
  status: 'idle' as 'idle' | 'connecting' | 'live' | 'retrying',
  events: [] as Change[],
  lastId: 0,
  attempt: 0,
  /** When the last stream opened, for the indicator's tooltip. */
  since: '' as string,
})

let source: EventSource | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let wanted = false
/** Counts the tries, so a ticket that arrives late does not open a second stream beside the newer one. */
let tries = 0
let everOpened = false
let refetchTimer: ReturnType<typeof setTimeout> | undefined
/** The gap was too long to replay: the next hello says from where to go on. */
let restart = false
// A plain list of callbacks: nothing renders it, so it needs no reactivity.
// eslint-disable-next-line svelte/prefer-svelte-reactivity
const listeners = new Set<Listener>()

/** Where the stream is: the API itself in production, or this site (through the proxy) when unset. */
export function streamBase(): string {
  return (env.PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '')
}

let stale = false

/**
 * Fetches the open page's data again, at most once per second however many changes arrive. The first change
 * starts the clock and the ones after it wait for the same fetch, so a busy warehouse cannot put it off.
 */
export function refetchSoon(delay = 900) {
  if (refetchTimer !== undefined) {
    if (delay > 0) return
    clearTimeout(refetchTimer)
  }
  refetchTimer = setTimeout(() => {
    refetchTimer = undefined
    if (document.visibilityState === 'visible') void invalidate('app:data')
    else stale = true
  }, delay)
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && stale) {
      stale = false
      void invalidate('app:data')
    }
  })
}

function close() {
  tries++
  source?.close()
  source = null
  clearTimeout(timer)
}

function retry() {
  close()
  if (!wanted) return
  state.status = 'retrying'
  timer = setTimeout(() => void connect(), backoff(state.attempt++))
}

async function connect() {
  if (!wanted) return
  close()
  const mine = tries
  state.status = everOpened ? 'retrying' : 'connecting'
  let ticket: Schemas['Ticket']
  try {
    ticket = await data(api.POST('/api/live/ticket'))
  } catch {
    if (mine === tries) retry()
    return
  }
  if (mine !== tries) return
  const after = state.lastId ? `&after=${state.lastId}` : ''
  const stream = new EventSource(
    `${streamBase()}${ticket.path}?ticket=${encodeURIComponent(ticket.ticket)}${after}`,
  )
  source = stream
  stream.addEventListener('hello', (event) => {
    const hello = JSON.parse((event as MessageEvent<string>).data) as Schemas['Hello']
    const reconnected = everOpened
    everOpened = true
    state.status = 'live'
    state.attempt = 0
    state.since = hello.time
    if (!state.lastId || restart) state.lastId = Math.max(state.lastId, hello.lastId)
    restart = false
    if (reconnected) refetchSoon(0)
  })
  stream.addEventListener('change', (event) => {
    const change = JSON.parse((event as MessageEvent<string>).data) as Change
    if (change.id <= state.lastId && state.events.some((e) => e.id === change.id)) return
    state.lastId = Math.max(state.lastId, change.id)
    // After a reconnect the last half minute comes again, so a change that was slow to commit can be an older one.
    state.events = [change, ...state.events].sort((a, b) => b.id - a.id).slice(0, 200)
    for (const listener of listeners) listener(change)
  })
  stream.addEventListener('reset', () => {
    restart = true
    refetchSoon(0)
  })
  // The browser would retry on its own with the same (soon expired) ticket; we take over instead.
  stream.onerror = () => {
    if (source === stream) retry()
  }
}

if (typeof window !== 'undefined') {
  // The browser keeps a page that was left for the way back, and its stream would stay open with it: six of them
  // and the next page gets none.
  window.addEventListener('pagehide', close)
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) void connect()
  })
}

export const live = {
  get status() {
    return state.status
  },
  get events() {
    return state.events
  },
  get since() {
    return state.since
  },
  start() {
    if (wanted) return
    wanted = true
    void connect()
  },
  stop() {
    wanted = false
    everOpened = false
    close()
    state.status = 'idle'
    state.events = []
    state.lastId = 0
    state.attempt = 0
  },
  /** Called for every change that arrives; returns the function that stops it. */
  on(listener: Listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}
