import type { Reroute } from '@sveltejs/kit'
import { deLocalizeUrl } from '$lib/paraglide/runtime'

/** /ar/items is the same route as /items; only the language differs. */
export const reroute: Reroute = (request) => deLocalizeUrl(request.url).pathname
