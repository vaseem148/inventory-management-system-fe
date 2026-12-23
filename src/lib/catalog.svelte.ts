/**
 * Reference data nearly every screen needs (warehouses, categories, suppliers, customers), loaded once after
 * sign-in and kept for the visit.
 */
import { api, data, type Schemas } from '$lib/api/client'
import { nameOf } from '$lib/i18n'

const state = $state({
  warehouses: [] as Schemas['ListWarehousesRow'][],
  categories: [] as Schemas['ListCategoriesRow'][],
  suppliers: [] as Schemas['ListSuppliersRow'][],
  customers: [] as Schemas['Customer'][],
  loaded: false,
})

let loading: Promise<void> | null = null

export const catalog = {
  get warehouses() {
    return state.warehouses
  },
  get categories() {
    return state.categories
  },
  get suppliers() {
    return state.suppliers
  },
  get customers() {
    return state.customers
  },
  get loaded() {
    return state.loaded
  },
  warehouse(id: number | null | undefined) {
    return state.warehouses.find((w) => w.id === id)
  },
  /**
   * Names in the page's language. Documents carry their warehouse, supplier and customer names in English
   * only, so the Arabic comes from the reference data; the English name stands in if the row is not there.
   */
  warehouseName(id: number | null | undefined, fallback = '') {
    const found = state.warehouses.find((w) => w.id === id)
    return found ? nameOf(found) : fallback
  },
  supplierName(id: number | null | undefined, fallback = '') {
    const found = state.suppliers.find((s) => s.id === id)
    return found ? nameOf(found) : fallback
  },
  customerName(id: number | null | undefined, fallback = '') {
    const found = state.customers.find((c) => c.id === id)
    return found ? nameOf(found) : fallback
  },
  load(force = false): Promise<void> {
    if (state.loaded && !force) return Promise.resolve()
    loading ??= (async () => {
      try {
        const [warehouses, categories, suppliers, customers] = await Promise.all([
          data(api.GET('/api/warehouses')),
          data(api.GET('/api/categories')),
          data(api.GET('/api/suppliers')),
          data(api.GET('/api/customers')),
        ])
        state.warehouses = warehouses
        state.categories = categories
        state.suppliers = suppliers
        state.customers = customers
        state.loaded = true
      } finally {
        loading = null
      }
    })()
    return loading
  },
  clear() {
    state.loaded = false
    state.warehouses = []
    state.categories = []
    state.suppliers = []
    state.customers = []
  },
}
