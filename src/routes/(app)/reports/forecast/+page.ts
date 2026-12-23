import { api, data } from '$lib/api/client'
import type { PageLoad } from './$types'

export const load: PageLoad = ({ depends }) => {
  depends('app:data')
  return { accuracy: data(api.GET('/api/forecast/accuracy')) }
}
