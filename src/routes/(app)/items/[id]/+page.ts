import { api, data } from '$lib/api/client'
import { intParam } from '$lib/utils'
import type { PageLoad } from './$types'

export const load: PageLoad = ({ depends, params, url }) => {
  depends('app:data')
  const id = Number(params.id)
  const before = intParam(url, 'before')
  return {
    id,
    before,
    item: data(api.GET('/api/items/{id}', { params: { path: { id } } })),
    ledger: data(
      api.GET('/api/items/{id}/ledger', { params: { path: { id }, query: { before, limit: 21 } } }),
    ),
  }
}
