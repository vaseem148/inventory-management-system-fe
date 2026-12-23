import { api, data } from '$lib/api/client'
import { prefs } from '$lib/prefs.svelte'
import type { PageLoad } from './$types'

export const load: PageLoad = ({ depends }) => {
  depends('app:data')
  const query = { status: 'sent,partial', warehouse: prefs.warehouse ?? undefined, limit: 200 }
  return { orders: data(api.GET('/api/purchase-orders', { params: { query } })) }
}
