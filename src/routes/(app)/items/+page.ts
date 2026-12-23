import { api, data } from '$lib/api/client'
import { prefs } from '$lib/prefs.svelte'
import { intParam } from '$lib/utils'
import type { PageLoad } from './$types'

const LIMIT = 50

const abcs = ['A', 'B', 'C'] as const
const xyzs = ['X', 'Y', 'Z'] as const
const storages = ['ambient', 'chilled', 'frozen'] as const
const filters = ['low', 'out', 'in_stock', 'expiring', 'held', 'overstock'] as const
const sorts = ['sku', 'name', 'value', 'available', 'cover'] as const

const pick = <T extends string>(options: readonly T[], value: string | null): T | undefined =>
  options.find((o) => o === value)

export const load: PageLoad = ({ depends, url }) => {
  depends('app:data')
  const p = url.searchParams
  const query = {
    q: p.get('q')?.trim() || undefined,
    category: intParam(url, 'category'),
    abc: pick(abcs, p.get('abc')),
    xyz: pick(xyzs, p.get('xyz')),
    storage: pick(storages, p.get('storage')),
    filter: pick(filters, p.get('filter')),
    sort: pick(sorts, p.get('sort')),
    warehouse: prefs.warehouse ?? undefined,
    limit: LIMIT,
    offset: intParam(url, 'offset') ?? 0,
  }
  return { query, page: data(api.GET('/api/items', { params: { query } })) }
}
