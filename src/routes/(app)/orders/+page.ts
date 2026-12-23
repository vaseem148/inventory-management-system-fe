import { api, data } from '$lib/api/client'
import { prefs } from '$lib/prefs.svelte'
import { intParam } from '$lib/utils'
import type { PageLoad } from './$types'

const views = {
  open: 'confirmed,picking,picked,packed',
  confirmed: 'confirmed',
  picking: 'picking',
  picked: 'picked',
  packed: 'packed',
  shipped: 'shipped',
  cancelled: 'cancelled',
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
    simulated: view === 'shipped' ? true : undefined,
    limit: 50,
    offset: intParam(url, 'offset') ?? 0,
  }
  return { view, query, orders: data(api.GET('/api/sales-orders', { params: { query } })) }
}
