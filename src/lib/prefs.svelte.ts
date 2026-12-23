/**
 * Choices that follow a person from page to page on this device: which warehouse they are looking at. On the
 * desk null means every warehouse together. The phone always works in one, and keeps its own choice, so a look
 * at the phone screens does not narrow the dashboard behind them.
 */
import { catalog } from '$lib/catalog.svelte'

const DESK = 'makhzan.warehouse'
const PHONE = 'makhzan.phone-warehouse'

function load(key: string): number | null {
  if (typeof localStorage === 'undefined') return null
  const saved = Number(localStorage.getItem(key))
  return Number.isInteger(saved) && saved > 0 ? saved : null
}

function save(key: string, id: number | null) {
  if (id === null) localStorage.removeItem(key)
  else localStorage.setItem(key, String(id))
}

const state = $state({
  warehouse: load(DESK),
  phone: load(PHONE),
  /** The warehouse of the order or count open on the phone, which wins over the choice while it is open. */
  document: null as number | null,
})

/** A saved warehouse that is no longer there (a new demo, another database) counts as no choice. */
const known = (id: number | null) => (id !== null && (!catalog.loaded || catalog.warehouse(id)) ? id : null)

export const prefs = {
  get warehouse() {
    return known(state.warehouse)
  },
  set warehouse(id: number | null) {
    state.warehouse = id
    save(DESK, id)
  },
  get phone(): number {
    return known(state.phone) ?? known(state.warehouse) ?? catalog.warehouses[0]?.id ?? 0
  },
  set phone(id: number) {
    state.phone = id
    save(PHONE, id)
  },
  get document() {
    return state.document
  },
  set document(id: number | null) {
    state.document = id
  },
}
