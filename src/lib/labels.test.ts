import { describe, expect, it } from 'vitest'
import {
  entityPath,
  itemName,
  problemText,
  refusal,
  statusLabel,
  actionLabel,
  demandClass,
  modelLabel,
  waitReason,
  summaryText,
  unitLabel,
  unitsLabel,
  zoneLabel,
} from './labels'
import { joined, nameOf } from './i18n'
import { m } from './paraglide/messages'
import { ApiError } from './problem'
import { intParam, withQuery } from './utils'

describe('labels', () => {
  it('names the codes the API sends, and shows an unknown one as it is', () => {
    expect(statusLabel('po', 'partial')).toBe('Partly received')
    expect(statusLabel('po', 'something_new')).toBe('something_new')
    expect(unitLabel('carton')).toBe('carton')
    expect(unitLabel('sack')).toBe('sack')
    expect(unitLabel(undefined)).toBe('')
    expect(zoneLabel('Quarantine')).toBe('Quarantine')
  })

  it('counts units in the singular and the plural', () => {
    expect([1, 0, 178].map((n) => unitsLabel('carton', n))).toEqual(['carton', 'cartons', 'cartons'])
    expect(unitsLabel('box', 2)).toBe('boxes')
    expect(unitsLabel('sack', 2)).toBe('sack')
    expect(m.uoms_carton({ count: 3 }, { locale: 'ar' })).toBe('كراتين')
    expect(m.uoms_carton({ count: 178 }, { locale: 'ar' })).toBe('كرتونة')
  })

  it('keeps a lot code and its date apart from right to left', () => {
    expect(joined(['LPI261212-02', '2 Aug 2028'], 'en')).toBe('LPI261212-02 · 2 Aug 2028')
    expect(joined(['—', null, undefined, ''], 'en')).toBe('—')
    expect(joined(['LPI261212-02', '2 أغسطس 2028'], 'ar')).toBe(
      '\u2068LPI261212-02\u2069 · \u20682 أغسطس 2028\u2069',
    )
  })

  it('shows the Arabic name where the API sends one, the English one where it does not', () => {
    expect(nameOf({ name: 'Feta Cheese', nameAr: 'جبنة فيتا' }, 'ar')).toBe('جبنة فيتا')
    expect(nameOf({ name: 'Feta Cheese' }, 'ar')).toBe('Feta Cheese')
    expect(nameOf({ name: 'Feta Cheese', nameAr: 'جبنة فيتا' }, 'en')).toBe('Feta Cheese')
  })

  it('corrects "1 lines" in the sentences of the log and nothing else', () => {
    expect(summaryText('Drafted PO-26-02055 with 1 lines')).toBe('Drafted PO-26-02055 with 1 line')
    expect(summaryText('Released SO-26-33666 to picking: 1 tasks')).toBe(
      'Released SO-26-33666 to picking: 1 task',
    )
    expect(summaryText('Drafted PO-26-02055 with 21 lines')).toBe('Drafted PO-26-02055 with 21 lines')
  })

  it('counts lines and days, with the forms Arabic needs', () => {
    expect(m.cc_created_done({ lines: 1, n: '1', number: 'CC-1' })).toBe('Count CC-1 started with 1 line')
    expect(m.cc_created_done({ lines: 25, n: '25', number: 'CC-1' })).toBe('Count CC-1 started with 25 lines')
    const days = (n: number) => m.days_n({ days: n, n: String(n) }, { locale: 'ar' })
    expect([1, 2, 7, 28, 100].map(days)).toEqual(['يوم واحد', 'يومان', '7 أيام', '28 يومًا', '100 يوم'])
  })

  it('explains a refusal: the sentence of the API in English, its code in Arabic', () => {
    expect(problemText('lot_reserved', '5 units of lot L1 are allocated.', 'en').title).toMatch(/^5 units/)
    expect(problemText('lot_reserved', '5 units of lot L1 are allocated.', 'ar').title).toBe(m.err_reserved())
    expect(problemText('bad_gtin', 'x', 'ar').title).toBe(m.err_invalid())
    expect(problemText('brand_new', 'x', 'ar').title).toBe(m.err_generic())
    const refused = new ApiError({
      status: 422,
      detail: 'validation failed',
      errors: [{ location: 'body.lines[0].qty', message: 'expected number >= 1' }],
    })
    expect(refused.message).toBe('validation failed: lines[0].qty expected number >= 1')
  })

  it('has words for everything a count can say', () => {
    for (const reason of ['value', 'percent', 'reserved', 'serials'])
      expect(waitReason(reason)).not.toBe(reason)
    expect(waitReason(null)).toBe('')
    expect(statusLabel('line', 'skipped')).toBe('Not counted')
    for (const action of ['recorded', 'cancelled', 'posted', 'rejected', 'submitted', 'created'])
      expect(actionLabel(`count.${action}`)).not.toBe(`count.${action}`)
    expect([modelLabel('no_demand'), demandClass('none')]).toEqual(['No demand', 'No demand'])
  })

  it('has a text of its own for each refusal that needs something else to be done', () => {
    const codes = [
      'counted_too_early',
      'counted_later',
      'corrected_since',
      'place_in_count',
      'too_many_places',
      'stock_reserved',
      'dispatch_dock',
      'lot_expiry_differs',
      'serial_other_lot',
      'source_short',
      'too_large',
      'bad_encoding',
      'column_twice',
      'barcode_taken',
    ]
    const texts = codes.map((code) => problemText(code, 'The sentence of the API.', 'ar').title)
    expect(new Set(texts).size).toBe(codes.length)
    expect(texts).not.toContain(m.err_generic())
  })

  it('says when to try again', () => {
    const after = (retryAfter?: number, lang: 'en' | 'ar' = 'en') =>
      refusal(new ApiError({ status: 429, code: 'too_many', detail: 'Too many tries.', retryAfter }), lang)
    expect(after()).toEqual({ title: 'Too many tries.' })
    expect(after(1).detail).toBe('Try again in 1 second.')
    expect(after(45).detail).toBe('Try again in 45 seconds.')
    expect(after(840).detail).toBe('Try again in 14 minutes.')
    expect(after(840, 'ar').detail).toBe('حاول بعد 14 دقيقة.')
  })

  it('finds where an activity row leads', () => {
    expect(entityPath('purchase_order', 7)).toBe('/purchase-orders/7')
    expect(entityPath('sales_order', 3)).toBe('/orders/3')
    expect(entityPath('location', 12)).toBe('/map?bin=12')
    expect(entityPath('forecast', 1)).toBeNull()
    expect(entityPath('item', null)).toBeNull()
  })

  it('takes a receipt row name from its order line', () => {
    const lines = [{ itemId: 1, name: 'Basmati Rice 1 kg', nameAr: 'أرز بسمتي 1 كغ' }]
    expect(itemName(lines, { itemId: 1, name: 'Basmati Rice 1 kg' })).toBe('Basmati Rice 1 kg')
    expect(itemName(lines, { itemId: 2, name: 'Ghee 1 L' })).toBe('Ghee 1 L')
  })
})

describe('addresses', () => {
  const url = new URL('http://localhost:3015/items?q=rice&abc=A&offset=50')

  it('changes the query and drops empty values', () => {
    expect(withQuery(url, { abc: 'B', offset: undefined })).toBe('/items?q=rice&abc=B')
    expect(withQuery(url, { q: '', held: true })).toBe('/items?abc=A&offset=50&held=true')
    expect(withQuery(url, { held: false, offset: 0 })).toBe('/items?q=rice&abc=A&offset=0')
  })

  it('reads whole positive numbers only', () => {
    expect(intParam(url, 'offset')).toBe(50)
    expect(intParam(new URL('http://x/?id=-1'), 'id')).toBeUndefined()
    expect(intParam(new URL('http://x/?id=1.5'), 'id')).toBeUndefined()
    expect(intParam(url, 'missing')).toBeUndefined()
  })
})
