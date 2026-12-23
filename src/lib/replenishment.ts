/**
 * The plan of GET /api/replenishment: what a group of suggestions turns into, and the sentences that explain a
 * quantity. A group is either an order to a supplier or a transfer from the warehouse that fills this one.
 */
import type { Schemas } from '$lib/api/client'
import { number, type Locale } from '$lib/format'
import { m } from '$lib/paraglide/messages'

type Group = Schemas['SuggestionGroup']
type Suggestion = Schemas['Suggestion']

export const keyOf = (g: Group): string =>
  `${g.kind}-${g.supplierId ?? 0}-${g.fromWarehouseId ?? 0}-${g.warehouseId}`

/** Items without a supplier are only shown: nobody knows where to order them. */
export const canDraft = (g: Group): boolean =>
  g.kind === 'transfer' ? g.fromWarehouseId !== null : g.supplierId !== null

/** The API takes 200 lines a draft; the most urgent come first and the rest is suggested again. */
export const draftOf = (g: Group): Schemas['DraftRequest'] => ({
  warehouseId: g.warehouseId,
  ...(g.kind === 'transfer'
    ? { fromWarehouseId: g.fromWarehouseId ?? undefined }
    : { supplierId: g.supplierId ?? undefined }),
  lines: g.lines.slice(0, 200).map((line) => ({ itemId: line.itemId, qty: line.qty })),
})

/** Why this quantity: the formula, then everything that made it smaller. `source` is the code it comes from. */
export function whyLines(s: Suggestion, source: string, l: Locale): string[] {
  const n = (value: number) => number(value, l)
  const days = (value: number) => m.days_n({ days: value, n: n(value) }, { locale: l })
  const point = {
    position: n(s.position),
    rop: n(s.reorderPoint),
    ss: n(s.safetyStock),
    lead: days(s.leadTimeDays),
  }
  const lines = [
    m.why_position(
      { available: n(s.available), onOrder: n(s.onOrder), inTransit: n(s.inTransit) },
      { locale: l },
    ),
    s.kind === 'transfer'
      ? m.why_transfer(point, { locale: l })
      : m.why_line({ ...point, eoq: n(s.eoq) }, { locale: l }),
  ]
  if (s.draftQty > 0) lines.push(m.why_drafts({ drafts: s.drafts ?? '', qty: n(s.draftQty) }, { locale: l }))
  const sellable = s.sellableQty
  if (s.limitedBy === 'shelf_life' && sellable !== null)
    lines.push(
      m.why_shelf(
        { wanted: n(s.wantedQty), days: days(s.shelfLifeDays), sellable: n(sellable) },
        { locale: l },
      ),
    )
  if (sellable !== null && s.qty > sellable)
    lines.push(m.why_careful({ sellable: n(sellable) }, { locale: l }))
  if (s.limitedBy === 'source')
    lines.push(
      s.qty > 0
        ? m.why_source({ code: source, qty: n(s.qty), wanted: n(s.wantedQty) }, { locale: l })
        : m.why_source_none({ code: source }, { locale: l }),
    )
  return lines
}
