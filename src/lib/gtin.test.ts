import { describe, expect, it } from 'vitest'
import { checkDigit, isGtin, isRestricted, normalizeScan } from './gtin'

describe('GTIN', () => {
  it('computes the GS1 check digit', () => {
    // Najma's Egyptian Rice 1 kg and its carton of ten, as the API holds them.
    expect(checkDigit('290100300074')).toBe(6)
    expect(checkDigit('1290100300074')).toBe(3)
    // Public examples: a GTIN-13 and a GTIN-8.
    expect(checkDigit('400638133393')).toBe(1)
    expect(checkDigit('9638507')).toBe(4)
  })

  it('accepts only whole numbers of the right length with the right check digit', () => {
    expect(isGtin('2901003000746')).toBe(true)
    expect(isGtin('12901003000743')).toBe(true)
    expect(isGtin('96385074')).toBe(true)
    expect(isGtin('2901003000747')).toBe(false)
    expect(isGtin('29010030007')).toBe(false)
    expect(isGtin('29010030007a6')).toBe(false)
  })

  it('knows restricted-circulation numbers', () => {
    expect(isRestricted('2901003000746')).toBe(true)
    expect(isRestricted('4006381333931')).toBe(false)
  })

  it('cleans what scanners send', () => {
    expect(normalizeScan('  2901003000746\n')).toBe('2901003000746')
    expect(normalizeScan(']E02901003000746')).toBe('2901003000746')
    // GS1-128 and DataMatrix carry the GTIN-14 after (01), with more element strings behind it.
    expect(normalizeScan('(01)12901003000743(10)SGC261219-01')).toBe('12901003000743')
    expect(normalizeScan('0102901003000746172801311')).toBe('2901003000746')
    // UPC-A is a GTIN-13 with a leading zero.
    expect(normalizeScan('036000291452')).toBe('0036000291452')
    // Bin labels and lot codes pass through untouched.
    expect(normalizeScan('JAFZ-A01-09-2')).toBe('JAFZ-A01-09-2')
  })
})
