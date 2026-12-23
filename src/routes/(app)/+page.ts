import { api, data } from '$lib/api/client'
import { prefs } from '$lib/prefs.svelte'
import type { PageLoad } from './$types'

export const load: PageLoad = ({ depends }) => {
  depends('app:data')
  const warehouse = prefs.warehouse ?? undefined
  return {
    dashboard: data(api.GET('/api/dashboard', { params: { query: { warehouse } } })),
  }
}
