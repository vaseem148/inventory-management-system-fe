import type { Handle } from '@sveltejs/kit'
import { m } from '$lib/paraglide/messages'
import { getTextDirection } from '$lib/paraglide/runtime'
import { paraglideMiddleware } from '$lib/paraglide/server'

/**
 * Pages: the locale comes from the URL only (English unless the path starts with /ar), and the very first
 * HTML already carries lang and dir, so a screen reader or a crawler never sees the wrong language.
 * /api is the proxy: it skips all of this.
 */
export const handle: Handle = async ({ event, resolve }) => {
  if (event.url.pathname === '/api' || event.url.pathname.startsWith('/api/')) return resolve(event)
  const response = await paraglideMiddleware(event.request, ({ request, locale }) => {
    event.request = request
    return resolve(event, {
      transformPageChunk: ({ html }) =>
        html
          .replace('%lang%', locale)
          .replace('%dir%', getTextDirection(locale))
          .replace('%description%', m.meta_description({}, { locale })),
    })
  })
  response.headers.set('x-content-type-options', 'nosniff')
  response.headers.set('referrer-policy', 'same-origin')
  response.headers.set('permissions-policy', 'camera=(self), microphone=(), geolocation=(), payment=()')
  return response
}
