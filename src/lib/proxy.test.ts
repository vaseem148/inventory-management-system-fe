import { describe, expect, it } from 'vitest'
import { problem, requestHeaders, responseHeaders, target } from './proxy'

describe('proxy', () => {
  it('passes only the headers the API needs, plus the client address', () => {
    const incoming = new Headers({
      authorization: 'Bearer abc',
      'content-type': 'application/json',
      'idempotency-key': 'k-12345678',
      cookie: 'makhzan_refresh=r',
      host: 'makhzan.vercel.app',
      origin: 'https://evil.example',
      'accept-encoding': 'gzip, br',
      'x-vercel-id': 'fra1::abc',
    })
    const out = requestHeaders(incoming, '203.0.113.9')
    expect(Object.fromEntries(out)).toEqual({
      authorization: 'Bearer abc',
      'content-type': 'application/json',
      'idempotency-key': 'k-12345678',
      cookie: 'makhzan_refresh=r',
      'x-forwarded-for': '203.0.113.9',
    })
  })

  it('returns the API answer headers, every cookie, and no encodings', () => {
    const upstream = new Headers({
      'content-type': 'application/json',
      'content-encoding': 'gzip',
      'content-length': '12',
      'idempotent-replayed': 'true',
      'x-request-id': 'r1',
      connection: 'keep-alive',
    })
    upstream.append('set-cookie', 'makhzan_refresh=a; Path=/api/auth; HttpOnly; SameSite=Lax')
    upstream.append('set-cookie', 'other=b; Path=/')
    const out = responseHeaders(upstream)
    expect(out.get('content-type')).toBe('application/json')
    expect(out.get('idempotent-replayed')).toBe('true')
    expect(out.get('content-encoding')).toBeNull()
    expect(out.get('content-length')).toBeNull()
    expect(out.get('connection')).toBeNull()
    expect(out.getSetCookie()).toHaveLength(2)
  })

  it('tells proxies not to buffer a live stream', () => {
    const out = responseHeaders(new Headers({ 'content-type': 'text/event-stream' }))
    expect(out.get('x-accel-buffering')).toBe('no')
  })

  it('keeps every request under /api on the API', () => {
    expect(target('http://localhost:4015', 'items/12/ledger', '?limit=3')?.href).toBe(
      'http://localhost:4015/api/items/12/ledger?limit=3',
    )
    expect(target('https://makhzan-api.onrender.com/', 'items/export.csv', '')?.href).toBe(
      'https://makhzan-api.onrender.com/api/items/export.csv',
    )
    expect(target('http://localhost:4015', '../health', '')).toBeNull()
    expect(target('http://localhost:4015', 'a/./b', '')).toBeNull()
    expect(target('http://localhost:4015', '//evil.example/x', '')?.origin).toBe('http://localhost:4015')
    expect(target('not a url', 'items', '')).toBeNull()
  })

  it('answers in the problem format when the API is away', async () => {
    const response = problem(502, 'api_unreachable', 'down')
    expect(response.status).toBe(502)
    expect(response.headers.get('content-type')).toBe('application/problem+json')
    expect(await response.json()).toMatchObject({ status: 502, code: 'api_unreachable', detail: 'down' })
  })
})
