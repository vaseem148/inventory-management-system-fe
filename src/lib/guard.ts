import { redirect } from '@sveltejs/kit'
import { catalog } from '$lib/catalog.svelte'
import { href, localeOf } from '$lib/i18n'
import { deLocalizeHref } from '$lib/paraglide/runtime'
import { session } from '$lib/session.svelte'

/** The sign-in page that leads back to `url` afterwards. */
export function signInHref(url: URL): string {
  const here = deLocalizeHref(url.pathname + url.search)
  const next = here && here !== '/' ? `?next=${encodeURIComponent(here)}` : ''
  return href(`/sign-in${next}`, localeOf(url))
}

/**
 * The page to open after signing in: a path of this site and nothing else. The address bar can say anything,
 * and browsers read "//host" and "/\\host" as another site.
 */
export function safeNext(wanted: string | null): string {
  if (!wanted?.startsWith('/')) return '/'
  const url = new URL(wanted, 'http://makhzan.invalid')
  return url.host === 'makhzan.invalid' ? url.pathname + url.search : '/'
}

/** Lets the page load for someone signed in; sends anyone else to sign in, and back here afterwards. */
export async function signedIn(url: URL): Promise<void> {
  if (!(await session.restore())) redirect(307, signInHref(url))
  await catalog.load()
}
