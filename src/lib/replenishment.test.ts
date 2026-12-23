import { describe, expect, it } from 'vitest'
import type { Schemas } from '$lib/api/client'
import { canDraft, draftOf, keyOf, whyLines } from './replenishment'

type Group = Schemas['SuggestionGroup']
type Suggestion = Schemas['Suggestion']

const line = (change: Partial<Suggestion> = {}) =>
  ({
    kind: 'purchase',
    itemId: 5,
    available: 166,
    onOrder: 484,
    inTransit: 0,
    position: 650,
    draftQty: 0,
    reorderPoint: 1634,
    safetyStock: 697,
    leadTimeDays: 18,
    eoq: 554,
    wantedQty: 1538,
    qty: 1538,
    sellableQty: 14625,
    shelfLifeDays: 540,
    sourceQty: null,
    ...change,
  }) as Suggestion

const purchase = {
  kind: 'purchase',
  supplierId: 7,
  fromWarehouseId: null,
  warehouseId: 1,
  lines: [line()],
} as Group
const transfer = {
  kind: 'transfer',
  supplierId: null,
  fromWarehouseId: 1,
  warehouseId: 2,
  lines: [line({ kind: 'transfer', itemId: 3, qty: 84 })],
} as Group

describe('groups of the plan', () => {
  it('keeps an order and a transfer for the same warehouse apart', () => {
    const others = [
      { ...purchase, warehouseId: 2 },
      { ...transfer, fromWarehouseId: 3 },
    ] as Group[]
    expect(new Set([purchase, transfer, ...others].map(keyOf)).size).toBe(4)
  })

  it('asks for a draft from the supplier or from the warehouse, never both', () => {
    expect(draftOf(purchase)).toEqual({ warehouseId: 1, supplierId: 7, lines: [{ itemId: 5, qty: 1538 }] })
    expect(draftOf(transfer)).toEqual({ warehouseId: 2, fromWarehouseId: 1, lines: [{ itemId: 3, qty: 84 }] })
  })

  it('sends 200 lines at the most, and nothing for items without a supplier', () => {
    const many = { ...purchase, lines: Array.from({ length: 250 }, (_, i) => line({ itemId: i })) }
    expect(draftOf(many).lines).toHaveLength(200)
    expect(canDraft(purchase)).toBe(true)
    expect(canDraft(transfer)).toBe(true)
    expect(canDraft({ ...purchase, supplierId: null })).toBe(false)
  })
})

describe('why this quantity', () => {
  it('names the parts of the position and the formula', () => {
    const [parts, formula, ...rest] = whyLines(line(), '', 'en')
    expect(parts).toBe('166 available, 484 on order, 0 on the road.')
    expect(formula).toMatch(/position of 650 .* reorder point of 1,634 \(18 days of demand and 697/)
    expect(rest).toEqual([])
  })

  it('does not speak of an order quantity for a transfer', () => {
    expect(whyLines(line({ kind: 'transfer', eoq: 0 }), 'JAFZ', 'en').join(' ')).not.toMatch(/economic/)
  })

  it('says what is on drafts and why it is less than the formula asks for', () => {
    const text = (change: Partial<Suggestion>) => whyLines(line(change), 'JAFZ', 'en').slice(2)
    expect(text({ draftQty: 40, drafts: 'PO-26-1' })).toEqual([
      'PO-26-1 already holds 40, which is taken off.',
    ])
    expect(text({ limitedBy: 'shelf_life', qty: 90, sellableQty: 90, shelfLifeDays: 10 })).toEqual([
      'Lowered from 1,538: with a shelf life of 10 days only about 90 can be sold in time.',
    ])
    // The least that the supplier delivers can be more than what sells in time.
    expect(text({ qty: 120, wantedQty: 120, sellableQty: 90 })).toEqual([
      'Careful: this is the smallest order, and only about 90 can be sold in time.',
    ])
    expect(text({ limitedBy: 'source', qty: 12 })).toEqual(['JAFZ has only 12 left to give, not 1,538.'])
    expect(text({ limitedBy: 'source', qty: 0 })).toEqual(['JAFZ has none left to give.'])
  })

  it('explains it in Arabic, too', () => {
    const lines = whyLines(
      line({ draftQty: 4, drafts: 'PO-26-1', limitedBy: 'source', qty: 3 }),
      'JAFZ',
      'ar',
    )
    expect(lines).toHaveLength(4)
    for (const sentence of lines) expect(sentence).toMatch(/[\u0600-\u06FF]/)
  })
})
