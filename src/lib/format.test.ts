import { describe, expect, it } from 'vitest'
import {
  addDays,
  dateOnly,
  day,
  daysUntil,
  dubaiToday,
  fullWeeks,
  money,
  number,
  percent,
  relative,
  signed,
  uplift,
  when,
} from './format'

describe('totals and factors', () => {
  it('writes a difference with its sign in front', () => {
    expect(signed(1.62, 'en', 1)).toBe('+1.6')
    expect(signed(-3, 'en')).toBe('-3')
    expect(signed(-0.01, 'en', 1)).toBe('0')
    // The mark keeps the sign on the left between Arabic words.
    expect(signed(3, 'ar')).toBe('\u200e+3')
    expect(signed(-1.6, 'ar', 1)).toBe('\u200e-1.6')
  })

  it('shows an event factor as the change it makes', () => {
    expect(uplift(1.4, 'en')).toBe('+40%')
    expect(uplift(0.8, 'en')).toBe('-20%')
    expect(uplift(1, 'en')).toBe('0%')
  })
})

describe('format', () => {
  it('shows fils as dirhams', () => {
    expect(money(93208560, 'en')).toBe('AED\u00a0932,085.60')
    expect(money(525, 'en')).toBe('AED\u00a05.25')
    expect(money(0, 'en')).toBe('AED\u00a00.00')
    expect(money(null, 'en')).toBe('—')
    expect(money(93208560, 'en', { compact: true })).toBe('AED\u00a0932.1K')
    expect(money(20, 'en', { compact: true })).toBe('AED\u00a00.20')
    expect(money(0, 'en', { compact: true })).toBe('AED\u00a00')
  })

  it('keeps Latin digits in Arabic, with the Arabic currency sign', () => {
    const shown = money(123450, 'ar')
    expect(shown).toContain('1,234.50')
    expect(shown).toMatch(/د\.إ/)
    expect(number(72209, 'ar')).toBe('72,209')
  })

  it('formats counts and shares', () => {
    expect(number(1234.567, 'en', 1)).toBe('1,234.6')
    expect(percent(0.9651, 'en')).toBe('96.5%')
    expect(percent(undefined, 'en')).toBe('—')
  })

  it('never moves a calendar date across midnight', () => {
    expect(day('2027-01-01T00:00:00Z', 'en')).toBe('1 Jan 2027')
    expect(day('2027-01-01', 'en', 'short')).toBe('1 Jan')
    expect(day(null, 'en')).toBe('—')
  })

  it('shows moments in Dubai time', () => {
    // 11:36 UTC is 15:36 in Dubai.
    expect(when('2026-12-22T11:36:48Z', 'en', false)).toBe('15:36')
    expect(when('2026-12-22T17:03:24+05:30', 'en')).toBe('22 Dec, 15:33')
  })

  it('counts days to a date from today in Dubai', () => {
    // 22:00 UTC on the 21st is already the 22nd in Dubai.
    expect(dubaiToday(new Date('2026-12-21T22:00:00Z'))).toBe('2026-12-22')
    expect(daysUntil('2026-12-19T00:00:00Z', '2026-12-22')).toBe(-3)
    expect(daysUntil('2027-01-01', '2026-12-22')).toBe(10)
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
  })

  it('leaves out the week that is still running', () => {
    const weekly = ['2026-06-22', '2026-06-29', '2026-12-14', '2026-12-21'].map((week) => ({
      week: `${week}T00:00:00Z`,
    }))
    expect(fullWeeks(weekly, '2026-12-23').map((w) => dateOnly(w.week))).toEqual([
      '2026-06-22',
      '2026-06-29',
      '2026-12-14',
    ])
    // On a Monday the week before has just ended.
    expect(fullWeeks(weekly, '2026-12-28')).toHaveLength(4)
  })

  it('says how long ago', () => {
    const now = Date.parse('2026-12-22T12:00:00Z')
    expect(relative('2026-12-22T11:57:00Z', 'en', now)).toBe('3 minutes ago')
    expect(relative('2026-12-24T12:00:00Z', 'en', now)).toBe('in 2 days')
  })
})
