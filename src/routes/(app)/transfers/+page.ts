import { api, data } from '$lib/api/client'
import { prefs } from '$lib/prefs.svelte'
import { intParam } from '$lib/utils'
import type { PageLoad } from './$types'

const views = {
  open: 'draft,in_transit',
  draft: 'draft',
  in_transit: 'in_transit',
  received: 'received',
  cancelled: 'cancelled',
  all: undefined,
} as const

export type _View = keyof typeof views

export const load: PageLoad = ({ depends, url }) => {
  depends('app:data')
  const asked = url.searchParams.get('status') ?? 'open'
  const view = (asked in views ? asked : 'open') as _View
  const query = {
    status: views[view],
    q: url.searchParams.get('q')?.trim() || undefined,
    warehouse: prefs.warehouse ?? undefined,
    limit: 50,
    offset: intParam(url, 'offset') ?? 0,
  }
  return { view, query, transfers: data(api.GET('/api/transfers', { params: { query } })) }
}
