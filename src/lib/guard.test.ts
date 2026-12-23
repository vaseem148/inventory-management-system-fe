import { describe, expect, it } from 'vitest'
import { safeNext, signInHref } from './guard'

describe('the way to the sign-in page and back', () => {
  it('leads back to the page that was asked for, in its language', () => {
    expect(signInHref(new URL('http://localhost/orders?status=picked'))).toBe(
      '/sign-in?next=%2Forders%3Fstatus%3Dpicked',
    )
    expect(signInHref(new URL('http://localhost/'))).toBe('/sign-in')
    expect(signInHref(new URL('http://localhost/ar/items/7'))).toBe('/ar/sign-in?next=%2Fitems%2F7')
    expect(safeNext('/orders?status=picked')).toBe('/orders?status=picked')
  })

  it('never leaves this site', () => {
    for (const wanted of [
      'https://evil.example',
      '//evil.example',
      '/\\evil.example',
      'javascript:alert(1)',
      '',
      null,
    ])
      expect(safeNext(wanted)).toBe('/')
    expect(safeNext('/\t/evil.example')).toBe('/')
  })
})
