import { prefs } from '$lib/prefs.svelte'
import { intParam } from '$lib/utils'
import type { PageLoad } from './$types'
import { count, counts } from '../lists'

export const load: PageLoad = async ({ depends, parent, url }) => {
  depends('app:data')
  await parent()
  const id = intParam(url, 'id')
  return { id, sessions: counts(prefs.phone), count: id ? count(id) : null }
}
