import { api, data } from '$lib/api/client'
import { intParam } from '$lib/utils'
import type { PageLoad } from './$types'

export const load: PageLoad = ({ depends, url }) => {
  depends('app:data')
  const before = intParam(url, 'before')
  const people = url.searchParams.get('people') === '1'
  return {
    before,
    people,
    history: data(
      api.GET('/api/activity', { params: { query: { before, people: people || undefined, limit: 41 } } }),
    ),
  }
}
