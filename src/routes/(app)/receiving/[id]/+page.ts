import { api, data } from '$lib/api/client'
import type { PageLoad } from './$types'

export const load: PageLoad = async ({ depends, params }) => {
  depends('app:data')
  const id = Number(params.id)
  const po = await data(api.GET('/api/purchase-orders/{id}', { params: { path: { id } } }))
  const items = [...new Set(po.lines.filter((l) => l.remaining > 0).map((l) => l.itemId))]
  const suggestions = await Promise.all(
    items.map(async (item) => {
      const bins = await data(
        api.GET('/api/putaway', { params: { query: { item, warehouse: po.warehouseId } } }),
      ).catch(() => [])
      return [item, bins] as const
    }),
  )
  return { po, putaway: Object.fromEntries(suggestions) }
}
