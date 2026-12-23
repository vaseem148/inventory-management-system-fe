import { api, data } from '$lib/api/client'
import type { PageLoad } from './$types'

/** Where goods without a bin wait. It is an extra choice, so the page does without it when nobody answers. */
const receivingDock = (warehouse: number) =>
  data(api.GET('/api/warehouses/{id}', { params: { path: { id: warehouse } } })).then(
    (map) => map.bins.find((place) => place.purpose === 'receiving')?.id ?? null,
    () => null,
  )

export const load: PageLoad = ({ depends, params }) => {
  depends('app:data')
  const id = Number(params.id)
  const transfer = data(api.GET('/api/transfers/{id}', { params: { path: { id } } })).then(async (t) => ({
    ...t,
    dock: t.status === 'in_transit' ? await receivingDock(t.toWarehouseId) : null,
  }))
  transfer.catch(() => {})
  return { id, transfer }
}
