import { api, data } from '$lib/api/client'
import { prefs } from '$lib/prefs.svelte'
import type { PageLoad } from './$types'

const windows = [30, 60, 90, 180] as const

export const load: PageLoad = ({ depends, url }) => {
  depends('app:data')
  const days = windows.find((d) => String(d) === url.searchParams.get('days')) ?? 30
  const warehouse = prefs.warehouse ?? undefined
  return { days, lots: data(api.GET('/api/reports/expiry', { params: { query: { days, warehouse } } })) }
}
