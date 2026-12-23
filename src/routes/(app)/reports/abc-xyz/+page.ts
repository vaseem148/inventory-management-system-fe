import { api, data } from '$lib/api/client'
import type { PageLoad } from './$types'

export const load: PageLoad = ({ depends }) => {
  depends('app:data')
  return { report: data(api.GET('/api/reports/abc-xyz')) }
}
