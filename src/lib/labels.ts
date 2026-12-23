/**
 * Words for the codes the API uses (statuses, reasons, roles, models), in the page's language, and the colour
 * each status wears. Unknown codes are shown as they are rather than hidden.
 */
import type { Tone } from '$lib/components/ui/Badge.svelte'
import { nameOf } from '$lib/i18n'
import { m } from '$lib/paraglide/messages'
import type { ApiError } from '$lib/problem'

type Words = Record<string, () => string>
const say = (words: Words, code: string | null | undefined) =>
  code && words[code] ? words[code]() : (code ?? '')

export const roleLabel = (role: string) =>
  say({ admin: m.role_admin, manager: m.role_manager, staff: m.role_staff, viewer: m.role_viewer }, role)

export const roleCan = (role: string) =>
  say(
    {
      admin: m.role_can_admin,
      manager: m.role_can_manager,
      staff: m.role_can_staff,
      viewer: m.role_can_viewer,
    },
    role,
  )

export type DocumentKind = 'po' | 'so' | 'pick' | 'transfer' | 'count' | 'line' | 'lot'

const statuses: Record<DocumentKind, Words> = {
  po: {
    draft: m.po_draft,
    sent: m.po_sent,
    partial: m.po_partial,
    received: m.po_received,
    closed: m.po_closed,
    cancelled: m.status_cancelled,
  },
  so: {
    confirmed: m.so_confirmed,
    picking: m.so_picking,
    picked: m.so_picked,
    packed: m.so_packed,
    shipped: m.so_shipped,
    cancelled: m.status_cancelled,
  },
  pick: { open: m.pick_open, done: m.pick_done, short: m.pick_short, cancelled: m.status_cancelled },
  transfer: {
    draft: m.tr_draft,
    in_transit: m.tr_in_transit,
    received: m.tr_received,
    cancelled: m.status_cancelled,
  },
  count: { open: m.cc_open, review: m.cc_review, closed: m.cc_closed, cancelled: m.status_cancelled },
  line: {
    pending: m.line_pending,
    counted: m.line_counted,
    approval: m.line_approval,
    rejected: m.line_rejected,
    posted: m.line_posted,
    skipped: m.line_skipped,
  },
  lot: { available: m.lot_available, quarantine: m.lot_quarantine, blocked: m.lot_blocked },
}

const tones: Record<string, Tone> = {
  draft: 'neutral',
  sent: 'info',
  partial: 'accent',
  received: 'success',
  closed: 'neutral',
  cancelled: 'neutral',
  confirmed: 'info',
  picking: 'accent',
  picked: 'primary',
  packed: 'primary',
  shipped: 'success',
  open: 'info',
  done: 'success',
  short: 'danger',
  in_transit: 'accent',
  review: 'warning',
  pending: 'neutral',
  counted: 'primary',
  approval: 'warning',
  rejected: 'danger',
  posted: 'success',
  skipped: 'neutral',
  available: 'success',
  quarantine: 'warning',
  blocked: 'danger',
}

export const statusLabel = (kind: DocumentKind, status: string) => say(statuses[kind], status)
export const statusTone = (status: string): Tone => tones[status] ?? 'neutral'

export const storageLabel = (storage: string | null | undefined) =>
  say(
    {
      ambient: m.storage_ambient,
      chilled: m.storage_chilled,
      frozen: m.storage_frozen,
      bulk: m.storage_bulk,
      dock: m.storage_dock,
    },
    storage,
  )

/** The item of a receipt in the page's language, from its order's lines: receipt rows carry the English name only. */
export function itemName(
  lines: { itemId: number; name: string; nameAr?: string | null }[],
  row: { itemId: number; name: string },
) {
  const line = lines.find((x) => x.itemId === row.itemId)
  return line ? nameOf(line) : row.name
}

/** Units of measure and pack names, which the API keeps as English words ("bag", "carton"). */
export const unitLabel = (unit: string | null | undefined) =>
  say(
    {
      each: m.uom_each,
      pack: m.uom_pack,
      tin: m.uom_tin,
      bag: m.uom_bag,
      box: m.uom_box,
      bottle: m.uom_bottle,
      carton: m.uom_carton,
      can: m.uom_can,
      jar: m.uom_jar,
      block: m.uom_block,
      tub: m.uom_tub,
      roll: m.uom_roll,
      tube: m.uom_tube,
    },
    unit,
  )

/** The unit after a number: "1 carton", "178 cartons". */
export const unitsLabel = (unit: string | null | undefined, count: number) => {
  const words: Record<string, (inputs: { count: number }) => string> = {
    each: m.uoms_each,
    pack: m.uoms_pack,
    tin: m.uoms_tin,
    bag: m.uoms_bag,
    box: m.uoms_box,
    bottle: m.uoms_bottle,
    carton: m.uoms_carton,
    can: m.uoms_can,
    jar: m.uoms_jar,
    block: m.uoms_block,
    tub: m.uoms_tub,
    roll: m.uoms_roll,
    tube: m.uoms_tube,
  }
  return (unit && words[unit]?.({ count })) || (unit ?? '')
}

/** Why the API suggests a bin for a delivery. */
export const putawayWhy = (why: string) =>
  say({ 'holds this item': m.putaway_holds, empty: m.putaway_empty }, why)

/** Zone names, which stock and bin rows carry in English only. */
export const zoneLabel = (name: string | null | undefined) =>
  say(
    {
      Docks: m.zone_docks,
      Ambient: m.storage_ambient,
      Bulk: m.storage_bulk,
      Chilled: m.storage_chilled,
      Frozen: m.storage_frozen,
      Quarantine: m.zone_quarantine,
    },
    name,
  )

export const moveReason = (reason: string) =>
  say(
    {
      receipt: m.move_receipt,
      putaway: m.move_putaway,
      relocate: m.move_relocate,
      pick: m.move_pick,
      ship: m.move_ship,
      transfer_out: m.move_transfer_out,
      transfer_in: m.move_transfer_in,
      count: m.move_count,
      adjustment: m.move_adjustment,
      scrap: m.move_scrap,
    },
    reason,
  )

export const placeKind = (kind: string, code: string) =>
  say(
    {
      supplier: m.place_supplier,
      customer: m.place_customer,
      adjustment: m.place_adjustment,
      scrap: m.place_scrap,
      transit: m.place_transit,
    },
    kind,
  ) || code

export const warehouseKind = (kind: string) =>
  say({ dc: m.wh_dc, warehouse: m.wh_warehouse, store: m.wh_store }, kind)

export const countReason = (reason: string) =>
  say({ abc: m.count_reason_abc, zone: m.count_reason_zone, spot: m.count_reason_spot }, reason)

/** Why the difference of a counted line waits for a manager. */
export const waitReason = (reason: string | null | undefined) =>
  say(
    {
      value: m.wait_value,
      percent: m.wait_percent,
      reserved: m.wait_reserved,
      serials: m.wait_serials,
    },
    reason,
  )

export const modelLabel = (model: string) =>
  say(
    {
      holt_winters: m.model_holt_winters,
      ses: m.model_ses,
      croston: m.model_croston,
      sba: m.model_sba,
      seasonal_naive: m.model_seasonal_naive,
      no_demand: m.model_no_demand,
    },
    model,
  )

export const demandClass = (cls: string) =>
  say(
    {
      smooth: m.class_smooth,
      intermittent: m.class_intermittent,
      erratic: m.class_erratic,
      lumpy: m.class_lumpy,
      none: m.class_none,
    },
    cls,
  )

export const abcAdvice = (cell: string) =>
  say(
    {
      AX: m.advice_ax,
      AY: m.advice_ay,
      AZ: m.advice_az,
      BX: m.advice_bx,
      BY: m.advice_by,
      BZ: m.advice_bz,
      CX: m.advice_cx,
      CY: m.advice_cy,
      CZ: m.advice_cz,
    },
    cell,
  )

/** The API counts "1 lines" in the sentences of its log. */
export const summaryText = (summary: string) =>
  summary.replace(/\b1 (line|unit|place|item|task|package)s\b/g, '1 $1')

/** What happened, for the activity feed and live toasts. */
export const actionLabel = (action: string) =>
  say(
    {
      'order.created': m.act_order_created,
      'order.allocated': m.act_order_allocated,
      'order.picked': m.act_order_picked,
      'order.packed': m.act_order_packed,
      'order.shipped': m.act_order_shipped,
      'order.cancelled': m.act_order_cancelled,
      'po.created': m.act_po_created,
      'po.updated': m.act_po_updated,
      'po.sent': m.act_po_sent,
      'po.closed': m.act_po_closed,
      'po.cancelled': m.act_po_cancelled,
      'po.received': m.act_po_received,
      'transfer.created': m.act_transfer_created,
      'transfer.shipped': m.act_transfer_shipped,
      'transfer.received': m.act_transfer_received,
      'transfer.cancelled': m.act_transfer_cancelled,
      'count.created': m.act_count_created,
      'count.submitted': m.act_count_submitted,
      'count.recorded': m.act_count_recorded,
      'count.cancelled': m.act_count_cancelled,
      'count.posted': m.act_count_posted,
      'count.rejected': m.act_count_rejected,
      'stock.opening': m.act_stock_opening,
      'stock.relocate': m.act_stock_relocate,
      'stock.scrap': m.act_stock_scrap,
      'stock.adjust_in': m.act_stock_adjust,
      'stock.adjust_out': m.act_stock_adjust,
      'lot.quarantine': m.act_lot_quarantine,
      'lot.blocked': m.act_lot_blocked,
      'lot.available': m.act_lot_available,
      'location.blocked': m.act_location_blocked,
      'user.created': m.act_user_created,
      'user.changed': m.act_user_changed,
      'items.imported': m.act_items_imported,
      'item.created': m.act_item_created,
      'item.updated': m.act_item_updated,
      'settings.changed': m.act_settings_changed,
      'alert.expiry': m.act_alert_expiry,
      'forecast.finished': m.act_forecast_finished,
    },
    action,
  ) || action

const problems: Words = {
  insufficient_stock: m.err_insufficient_stock,
  nothing_available: m.err_insufficient_stock,
  location_blocked: m.err_location_blocked,
  lot_expired: m.err_lot_expired,
  lot_on_hold: m.err_lot_on_hold,
  over_receipt: m.err_over_receipt,
  expiry_required: m.err_expiry_required,
  lot_required: m.err_lot_required,
  serials_required: m.err_serials_required,
  idempotency_key_reused: m.err_key_reused,
  forbidden: m.err_forbidden,
  unauthorized: m.err_unauthorized,
  too_many: m.err_too_many,
  overloaded: m.err_busy,
  busy: m.err_busy,
  warming_up: m.warming_title,
  api_unreachable: m.err_unreachable,
  not_found: m.error_not_found,
  conflict: m.err_conflict,
  stock_changed: m.err_conflict,
  invalid: m.err_invalid,
  already_expired: m.err_lot_expired,
  bad_transition: m.err_step,
  not_draft: m.err_step,
  not_confirmed: m.err_step,
  not_picking: m.err_step,
  not_picked: m.err_step,
  not_packed: m.err_step,
  not_receivable: m.err_step,
  not_in_transit: m.err_step,
  not_waiting: m.err_step,
  count_closed: m.err_step,
  task_done: m.err_step,
  too_late: m.err_step,
  already_reserved: m.err_step,
  reservation_gone: m.err_step,
  already_cancelled: m.err_already_cancelled,
  nothing_picked: m.err_lines,
  bad_quantity: m.err_quantity,
  bad_packages: m.err_quantity,
  bin_reserved: m.err_reserved,
  lot_reserved: m.err_reserved,
  stock_reserved: m.err_count_reserved,
  duplicate_item: m.err_item_twice,
  line_twice: m.err_item_twice,
  too_many_lines: m.err_too_many_lines,
  no_lines: m.err_lines,
  nothing_to_order: m.err_lines,
  items_required: m.err_lines,
  location_required: m.err_location,
  not_a_bin: m.err_location,
  dispatch_dock: m.err_dispatch_dock,
  wrong_location: m.err_location,
  wrong_warehouse: m.err_location,
  other_warehouse: m.err_location,
  zone_required: m.err_location,
  same_location: m.err_same_place,
  same_warehouse: m.err_same_place,
  wrong_lot: m.err_lot_other,
  lot_not_tracked: m.err_lot_other,
  lot_expiry_differs: m.err_lot_expiry,
  serial_elsewhere: m.err_serials_wrong,
  serial_unknown: m.err_serials_wrong,
  serial_exists: m.err_serials_wrong,
  serials_repeated: m.err_serials_wrong,
  serials_not_tracked: m.err_serials_wrong,
  serial_other_lot: m.err_serial_lot,
  note_required: m.err_why,
  reason_required: m.err_why,
  nothing_to_count: m.err_nothing_to_count,
  nothing_counted: m.err_nothing_to_count,
  counted_too_early: m.err_counted_early,
  counted_later: m.err_counted_later,
  corrected_since: m.err_count_again,
  place_in_count: m.err_place_in_count,
  too_many_places: m.err_too_many_places,
  no_suggestions: m.err_no_suggestions,
  source_short: m.err_source_short,
  supplier_or_warehouse: m.err_supplier_or_warehouse,
  bad_csv: m.err_file,
  empty_file: m.err_file,
  missing_column: m.err_file,
  too_many_rows: m.err_too_large,
  too_large: m.err_too_large,
  bad_encoding: m.err_encoding,
  column_twice: m.err_column_twice,
  import_rejected: m.err_file,
  last_admin: m.err_last_admin,
  no_admin: m.err_last_admin,
  email_taken: m.err_email_taken,
  weak_password: m.err_password,
  forecast_running: m.err_running,
  price_required: m.err_price,
  bad_price: m.err_price,
  duplicate: m.err_duplicate,
  category_exists: m.err_duplicate,
  barcode_taken: m.err_barcode,
  barcode_twice: m.err_barcode,
  bad_text: m.err_bad_text,
  too_long: m.err_too_long,
}

/**
 * What to say when the API refused something. English shows the API's own sentence, which is the most precise;
 * Arabic shows the translation of its stable code, since the API writes its sentences in English only.
 */
export function problemText(
  code: string | undefined,
  detail: string,
  lang: 'en' | 'ar',
): { title: string; detail?: string } {
  if (lang === 'en') return { title: detail || m.err_generic() }
  if (code && problems[code]) return { title: problems[code]() }
  return { title: code?.startsWith('bad_') ? m.err_invalid() : m.err_generic() }
}

/** The same for an answer of the API, with the time after which it is worth trying again. */
export function refusal(error: ApiError, lang: 'en' | 'ar'): { title: string; detail?: string } {
  const text = problemText(error.code, error.message, lang)
  const seconds = error.problem.retryAfter
  if (!seconds) return text
  const minutes = Math.ceil(seconds / 60)
  return {
    ...text,
    detail:
      seconds < 90
        ? m.retry_in({ seconds, n: String(seconds) }, { locale: lang })
        : m.retry_in_minutes({ minutes, n: String(minutes) }, { locale: lang }),
  }
}

/** Where an activity row or live change leads: the document, item or bin it is about. */
export function entityPath(entity: string, id: number | null | undefined): string | null {
  if (!id) return null
  switch (entity) {
    case 'purchase_order':
      return `/purchase-orders/${id}`
    case 'sales_order':
      return `/orders/${id}`
    case 'transfer':
      return `/transfers/${id}`
    case 'count':
      return `/counts/${id}`
    case 'item':
      return `/items/${id}`
    case 'location':
      return `/map?bin=${id}`
    default:
      return null
  }
}
