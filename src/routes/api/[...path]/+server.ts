import { env } from '$env/dynamic/private'
import { problem, requestHeaders, responseHeaders, target } from '$lib/proxy'
import type { RequestHandler } from './$types'

/**
 * Passes /api on to the Go API. The browser only ever talks to this site, so the refresh cookie the API sets is
 * first-party here and SameSite=Lax holds. The answer is streamed back as it comes.
 */
const proxy: RequestHandler = async ({ request, params, url, getClientAddress }) => {
  const to = target(env.API_URL || 'http://localhost:4015', params.path, url.search)
  if (!to) return problem(400, 'bad_path', 'That path is not part of the API.')
  const withBody = request.method !== 'GET' && request.method !== 'HEAD'
  let upstream: Response
  try {
    upstream = await fetch(to, {
      method: request.method,
      headers: requestHeaders(request.headers, getClientAddress()),
      body: withBody ? await request.arrayBuffer() : undefined,
      redirect: 'manual',
      signal: request.signal,
    })
  } catch {
    return problem(
      502,
      'api_unreachable',
      'The inventory service cannot be reached right now. On a free host it may be waking up: try again in a minute.',
    )
  }
  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders(upstream.headers) })
}

export const GET = proxy
export const POST = proxy
export const PUT = proxy
export const PATCH = proxy
export const DELETE = proxy
