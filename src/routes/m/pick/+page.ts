import { prefs } from '$lib/prefs.svelte'
import type { PageLoad } from './$types'
import { picks } from '../lists'

export const load: PageLoad = async ({ depends, parent }) => {
  depends('app:data')
  await parent()
  const warehouse = prefs.phone
  return { warehouse, queue: picks(warehouse) }
}
