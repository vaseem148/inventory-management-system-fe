/**
 * Numbers, money and dates as people in the UAE read them. Money is stored in fils (1 AED = 100 fils) and only
 * turned into dirhams here. Times are shown in Asia/Dubai; dates without a time (expiry, expected on) are
 * calendar dates and are never shifted by a time zone.
 */
export type Locale = 'en' | 'ar'

/** Arabic keeps Latin digits: SKUs, bins and quantities on a warehouse floor are written that way. */
export const tag = (locale: Locale) => (locale === 'ar' ? 'ar-AE-u-nu-latn' : 'en-AE')

const cache = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat | Intl.RelativeTimeFormat>()
function cached<T extends Intl.NumberFormat | Intl.DateTimeFormat | Intl.RelativeTimeFormat>(
  key: string,
  make: () => T,
): T {
  let found = cache.get(key) as T | undefined
  if (!found) {
    found = make()
    cache.set(key, found)
  }
  return found
}

/** AED from fils: "AED 1,234.50". `compact` gives "AED 1.2M" for tiles. */
export function money(fils: number | null | undefined, locale: Locale, { compact = false } = {}): string {
  if (fils == null) return '—'
  // Rounding to one digit is for thousands and up; "AED 0.2" is not how anyone writes 20 fils.
  if (fils !== 0 && Math.abs(fils) < 100_000) compact = false
  const options: Intl.NumberFormatOptions = compact
    ? {
        style: 'currency',
        currency: 'AED',
        notation: 'compact',
        minimumFractionDigits: 0,
        maximumFractionDigits: 1,
      }
    : { style: 'currency', currency: 'AED', minimumFractionDigits: 2, maximumFractionDigits: 2 }
  return cached(`m${locale}${compact}`, () => new Intl.NumberFormat(tag(locale), options)).format(fils / 100)
}

export function number(n: number | null | undefined, locale: Locale, digits = 0): string {
  if (n == null || Number.isNaN(n)) return '—'
  return cached(
    `n${locale}${digits}`,
    () => new Intl.NumberFormat(tag(locale), { maximumFractionDigits: digits, minimumFractionDigits: 0 }),
  ).format(n)
}

export function percent(share: number | null | undefined, locale: Locale, digits = 1): string {
  if (share == null || Number.isNaN(share)) return '—'
  return cached(
    `p${locale}${digits}`,
    () => new Intl.NumberFormat(tag(locale), { style: 'percent', maximumFractionDigits: digits }),
  ).format(share)
}

/** A difference: "+3", "-1.6", "0". The sign stays on the left of its number between Arabic words, too. */
export function signed(n: number, locale: Locale, digits = 0): string {
  return cached(
    `s${locale}${digits}`,
    () => new Intl.NumberFormat(tag(locale), { maximumFractionDigits: digits, signDisplay: 'exceptZero' }),
  ).format(n)
}

/** How much an event changes demand. The API gives a factor: 1.4 is "+40%", 0.8 is "-20%". */
export function uplift(factor: number, locale: Locale): string {
  return cached(
    `u${locale}`,
    () =>
      new Intl.NumberFormat(tag(locale), {
        style: 'percent',
        maximumFractionDigits: 0,
        signDisplay: 'exceptZero',
      }),
  ).format(factor - 1)
}

/** The calendar date in a value such as "2027-01-01" or "2027-01-01T00:00:00Z". */
export function dateOnly(value: string): string {
  return value.slice(0, 10)
}

/** A calendar date: "1 Jan 2027". */
export function day(
  value: string | null | undefined,
  locale: Locale,
  style: 'medium' | 'short' = 'medium',
): string {
  if (!value) return '—'
  const [y, mo, d] = dateOnly(value).split('-').map(Number)
  const date = new Date(Date.UTC(y!, (mo ?? 1) - 1, d ?? 1))
  const options: Intl.DateTimeFormatOptions =
    style === 'short'
      ? { day: 'numeric', month: 'short', timeZone: 'UTC' }
      : { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }
  return cached(`d${locale}${style}`, () => new Intl.DateTimeFormat(tag(locale), options)).format(date)
}

/** A moment, in Dubai time: "22 Dec 2026, 17:03". */
export function when(value: string | null | undefined, locale: Locale, withDate = true): string {
  if (!value) return '—'
  const options: Intl.DateTimeFormatOptions = withDate
    ? {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
        timeZone: 'Asia/Dubai',
      }
    : { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Dubai' }
  return cached(`w${locale}${withDate}`, () => new Intl.DateTimeFormat(tag(locale), options)).format(
    new Date(value),
  )
}

/** "3 minutes ago", "in 2 days". */
export function relative(value: string, locale: Locale, now = Date.now()): string {
  const seconds = (new Date(value).getTime() - now) / 1000
  const rtf = cached(`r${locale}`, () => new Intl.RelativeTimeFormat(tag(locale), { numeric: 'auto' }))
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ['day', 86_400],
    ['hour', 3600],
    ['minute', 60],
  ]
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit)
  }
  return rtf.format(Math.round(seconds), 'second')
}

/** Today in Dubai, as YYYY-MM-DD. */
export function dubaiToday(now = new Date()): string {
  return new Date(now.getTime() + 4 * 3600_000).toISOString().slice(0, 10)
}

/** Whole days from today (in Dubai) to a calendar date; negative when it is past. */
export function daysUntil(value: string, today = dubaiToday()): number {
  return Math.round((Date.parse(dateOnly(value)) - Date.parse(today)) / 86_400_000)
}

/** Adds days to a YYYY-MM-DD date. */
export function addDays(value: string, days: number): string {
  return new Date(Date.parse(dateOnly(value)) + days * 86_400_000).toISOString().slice(0, 10)
}

/** The weeks that are over: the running one would always look like a collapse. Weeks start on a Monday. */
export function fullWeeks<Week extends { week: string }>(weekly: Week[], today = dubaiToday()): Week[] {
  return weekly.filter(({ week }) => addDays(week, 7) <= today)
}
