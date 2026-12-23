/**
 * The typed API client. Every request goes to /api on this site (the SvelteKit proxy), carries the access token
 * from memory, refreshes it once on a 401, and waits politely while the API is still setting up the demo.
 */
import createClient from 'openapi-fetch'
import { LostAnswers } from '$lib/lost'
import { ApiError, problemFrom, retryAfter } from '$lib/problem'
import { status } from '$lib/status.svelte'
import { refresh, settled, token } from '$lib/session.svelte'
import type { components, paths } from './schema'

export type Schemas = components['schemas']

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms))

function withToken(request: Request): Request {
  const copy = request.clone()
  const current = token()
  if (current) copy.headers.set('authorization', `Bearer ${current}`)
  return copy
}

const lostAnswers = new LostAnswers()

/** A change from the desk. Doing it again after its answer was lost must not book it twice. */
async function change(request: Request): Promise<Response> {
  const fresh = request.headers.get('idempotency-key')
  if (!fresh) return authedFetch(request)
  const what = `${request.method} ${request.url} ${await request.clone().text()}`
  const key = lostAnswers.keyFor(what, fresh)
  request.headers.set('idempotency-key', key)
  try {
    const response = await authedFetch(request)
    // Trouble on the way (the proxy, a time-out) says nothing about what the API did.
    if (response.status >= 500) lostAnswers.lost(what, key)
    else lostAnswers.answered(what)
    return response
  } catch (error) {
    lostAnswers.lost(what, key)
    throw error
  }
}

/**
 * fetch for API calls. `wait: false` is for the outbox, which has its own retry plan and must not sit in a loop
 * while the API warms up.
 */
export async function authedFetch(request: Request, { wait = true } = {}): Promise<Response> {
  // The first requests of a page load wait for its one session refresh instead of going out without a token.
  if (!token()) await settled()
  for (let attempt = 0; ; attempt++) {
    const sent = token()
    let response = await fetch(withToken(request))
    // Only a token that was sent can have run out; without one, the refresh just made says there is no session.
    if (
      response.status === 401 &&
      sent &&
      !new URL(request.url, location.href).pathname.startsWith('/api/auth/')
    ) {
      if (await refresh()) {
        // An unread body keeps the request open in the browser; let it go before asking again.
        await response.body?.cancel().catch(() => {})
        response = await fetch(withToken(request))
      }
    }
    if (response.status === 503 && wait && attempt < 40) {
      const problem = await problemFrom(response)
      if (problem.code === 'warming_up') {
        const seconds = retryAfter(response, 10, 60)
        status.warming = seconds
        await sleep(seconds * 1000)
        continue
      }
    }
    status.warming = 0
    return response
  }
}

export const api = createClient<paths>({ baseUrl: '', fetch: change })

/**
 * The answer of an openapi-fetch call, or an ApiError with the API's problem. Loads hand these promises to the
 * page unawaited; when the page never shows (a redirect to sign-in), nobody awaits them, so a refusal must not
 * become an unhandled rejection. Whoever awaits the promise still gets the error.
 */
export function data<T>(
  call: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<NonNullable<T>> {
  const answer = (async () => {
    const { data, error, response } = await call
    if (error !== undefined || !response.ok) {
      throw new ApiError(
        typeof error === 'object' && error !== null && 'status' in error
          ? {
              ...(error as ApiError['problem']),
              retryAfter: response.headers.has('retry-after') ? retryAfter(response) : undefined,
            }
          : await problemFrom(response),
      )
    }
    return data as NonNullable<T>
  })()
  answer.catch(() => {})
  return answer
}

/** A fresh Idempotency-Key for one change. */
export const key = () => crypto.randomUUID()
