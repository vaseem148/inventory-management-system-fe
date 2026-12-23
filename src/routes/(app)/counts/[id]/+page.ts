import { api, data } from '$lib/api/client'
import type { PageLoad } from './$types'

export const load: PageLoad = ({ depends, params }) => {
  depends('app:data')
  const id = Number(params.id)
  return { id, count: data(api.GET('/api/counts/{id}', { params: { path: { id } } })) }
}
