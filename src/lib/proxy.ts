/**
 * What the server proxy passes between the browser and the API. Only named headers cross, so nothing the
 * browser or the host adds by itself (Host, Origin, encodings, Vercel headers) reaches the API, and the API's
 * hop-by-hop headers never reach the browser.
 */
export const requestHeaderNames = [
  'authorization',
  'content-type',
  'accept',
  'accept-language',
  'idempotency-key',
  'last-event-id',
  'cookie',
] as const

export const responseHeaderNames = [
  'content-type',
  'content-disposition',
  'cache-control',
  'idempotent-replayed',
  'retry-after',
  'x-request-id',
  'location',
] as const

export function requestHeaders(incoming: Headers, clientAddress: string): Headers {
  const out = new Headers()
  for (const name of requestHeaderNames) {
    const value = incoming.get(name)
    if (value !== null) out.set(name, value)
  }
  if (clientAddress) out.set('x-forwarded-for', clientAddress)
  return out
}

export function responseHeaders(upstream: Headers): Headers {
  const out = new Headers()
  for (const name of responseHeaderNames) {
    const value = upstream.get(name)
    if (value !== null) out.set(name, value)
  }
  for (const cookie of upstream.getSetCookie()) out.append('set-cookie', cookie)
  if (out.get('content-type')?.startsWith('text/event-stream')) out.set('x-accel-buffering', 'no')
  return out
}

/** The API address for a proxied path, or null when the path tries to leave /api. */
export function target(api: string, path: string, search: string): URL | null {
  let base: URL
  try {
    base = new URL(api)
  } catch {
    return null
  }
  const parts = path.split('/').filter((part) => part !== '')
  if (parts.some((part) => part === '.' || part === '..' || part.includes('\\'))) return null
  const url = new URL(`/api/${parts.map(encodeURIComponent).join('/')}${search}`, base)
  return url.origin === base.origin ? url : null
}

/** A problem answer in the API's own shape, for when the API cannot be reached at all. */
export function problem(status: number, code: string, detail: string): Response {
  return new Response(
    JSON.stringify({ title: status === 502 ? 'Bad Gateway' : 'Error', status, code, detail }),
    {
      status,
      headers: { 'content-type': 'application/problem+json', 'cache-control': 'no-store' },
    },
  )
}
