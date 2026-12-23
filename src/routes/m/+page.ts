import { prefs } from '$lib/prefs.svelte'
import type { PageLoad } from './$types'
import { counts, orders, picks } from './lists'

export const load: PageLoad = async ({ depends, parent }) => {
  depends('app:data')
  await parent()
  const warehouse = prefs.phone
  const howMany = <T>(list: Promise<{ value: T[] }>) =>
    list.then(
      ({ value }) => value.length,
      () => undefined,
    )
  return {
    picks: howMany(picks(warehouse)),
    receipts: howMany(orders(warehouse)),
    counts: howMany(counts(warehouse)),
  }
}
