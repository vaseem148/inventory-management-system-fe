/**
 * Language helpers. English at every unprefixed path, Arabic under /ar; the locale comes only from the URL.
 */
import { deLocalizeHref, extractLocaleFromUrl, getLocale, localizeHref } from '$lib/paraglide/runtime'
import type { Locale } from '$lib/format'

export function locale(): Locale {
  return getLocale() === 'ar' ? 'ar' : 'en'
}

export function localeOf(url: URL | string): Locale {
  return extractLocaleFromUrl(url) === 'ar' ? 'ar' : 'en'
}

/** A path in the language of the page: "/items" stays in English, becomes "/ar/items" in Arabic. */
export function href(path: string, to: Locale = locale()): string {
  return localizeHref(path, { locale: to })
}

/** The same page in the other language, for the switch. */
export function switchHref(url: URL): string {
  const here = deLocalizeHref(url.pathname + url.search)
  return localizeHref(here, { locale: localeOf(url) === 'ar' ? 'en' : 'ar' })
}

/** The path of a page without its language prefix, for matching the navigation. */
export function plain(pathname: string): string {
  return deLocalizeHref(pathname)
}

/**
 * Codes, dates and amounts on one line: "LPI261212-02 · 2 Aug 2028". Right to left, a Latin code pulls the digits
 * that follow it to its own side and tears the date apart, so in Arabic every part is isolated.
 */
export function joined(parts: (string | null | undefined | false)[], to: Locale = locale()): string {
  const shown = parts.filter((part) => !!part)
  return (to === 'ar' ? shown.map((part) => `\u2068${part}\u2069`) : shown).join(' · ')
}

/** The name in the page's language, when the API has one. */
export function nameOf(row: { name: string; nameAr?: string | null }, to: Locale = locale()): string {
  return to === 'ar' && row.nameAr ? row.nameAr : row.name
}
