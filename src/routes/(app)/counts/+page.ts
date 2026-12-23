import { api, data } from '$lib/api/client'
import { catalog } from '$lib/catalog.svelte'
import { prefs } from '$lib/prefs.svelte'
import { intParam } from '$lib/utils'
import type { PageLoad } from './$types'

const views = {
  active: 'open,review',
  open: 'open',
  review: 'review',
  closed: 'closed',
  cancelled: 'cancelled',
  all: undefined,
} as const

export type _View = keyof typeof views

export const load: PageLoad = async ({ depends, url, parent }) => {
  depends('app:data')
  await parent()
  const asked = url.searchParams.get('status') ?? 'active'
  const view = (asked in views ? asked : 'active') as _View
  const query = {
    status: views[view],
    q: url.searchParams.get('q')?.trim() || undefined,
    warehouse: prefs.warehouse ?? undefined,
    limit: 50,
    offset: intParam(url, 'offset') ?? 0,
  }
  const due = prefs.warehouse ?? catalog.warehouses[0]?.id ?? 1
  return {
    view,
    query,
    due,
    counts: data(api.GET('/api/counts', { params: { query } })),
    schedule: data(api.GET('/api/counts/schedule', { params: { query: { warehouse: due, within: 7 } } })),
  }
}
