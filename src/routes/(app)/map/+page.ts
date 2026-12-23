import { api, data } from '$lib/api/client'
import { catalog } from '$lib/catalog.svelte'
import { prefs } from '$lib/prefs.svelte'
import { intParam } from '$lib/utils'
import type { PageLoad } from './$types'

const modes = ['fill', 'picks', 'expiry'] as const
export type _Mode = (typeof modes)[number]

export const load: PageLoad = async ({ depends, url, parent }) => {
  depends('app:data')
  await parent()
  const id = intParam(url, 'warehouse') ?? prefs.warehouse ?? catalog.warehouses[0]?.id ?? 1
  const mode = modes.find((m) => m === url.searchParams.get('show')) ?? 'fill'
  return {
    id,
    mode,
    bin: intParam(url, 'bin'),
    map: data(api.GET('/api/warehouses/{id}', { params: { path: { id } } })),
  }
}
