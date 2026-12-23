/**
 * Drives the built app in Chrome the way people use it, against the running API, and checks what they see.
 * It makes the documents it needs through the API first, so it runs on a fresh database and on a used one.
 *
 *   makhzan-api on :4015; export PUBLIC_API_URL=http://localhost:4015; pnpm build && pnpm preview; then pnpm drive
 */
import { API, WEB, asRole, click, launch, open, settle, signIn, sleep } from './browser.mjs'
import { paleTexts } from './contrast.mjs'
import { SWITCH, en, finish, look, must, newPage, noise, step, until, using as usingIn } from './steps.mjs'

const using = (label, options, run) => usingIn(browser, label, options, run)

// ---------------------------------------------------------------------------------------------------------------

const health = await fetch(`${API}/api/health`).catch(() => null)
if (!health?.ok) throw new Error(`The API at ${API} does not answer /api/health.`)
const { demo } = await health.json()
const manager = await asRole('manager')
const admin = await asRole('admin')

/** Fixtures: an item with stock to sell and move in warehouse 1, a customer, and a supplier offer to buy from. */
const [warehouse, other] = await manager.get('/api/warehouses')
const free = (item) => item.available
const inFirst = (await manager.get(`/api/items?warehouse=${warehouse.id}&limit=200`)).items
const stocked = inFirst
  .filter((item) => item.active && !item.trackSerials && free(item) >= 40)
  .sort((a, b) => free(b) - free(a))
must(stocked.length >= 2, 'no item has 40 units free in the first warehouse')
const [sellItem, moveItem] = stocked
const serialItem = inFirst.find((item) => item.active && item.trackSerials && free(item) >= 2)
must(serialItem, 'no item with serial numbers has 2 units free in the first warehouse')
const [customer] = await manager.get('/api/customers')
const supplierRows = await manager.get('/api/suppliers')
let offer = null
for (const supplier of supplierRows.filter((s) => s.active && s.items > 0)) {
  const detail = await manager.get(`/api/suppliers/${supplier.id}`)
  const item = detail.items.find((row) => stocked.some((s) => s.id === row.itemId)) ?? null
  if (item) {
    offer = { supplier, item }
    break
  }
}
must(offer, 'no supplier sells an item without serial numbers')
console.log(
  `fixtures: sell ${sellItem.sku}, move ${moveItem.sku}, buy ${offer.item.sku} from ${offer.supplier.code}, ${warehouse.code} → ${other.code}`,
)

const browser = await launch()
const made = { po: 0, so: 0, transfer: 0, count: 0, item: sellItem.id }
try {
  // --- Language ------------------------------------------------------------------------------------------------
  await step('English at / whatever the browser asks for', async () => {
    const first = await (await fetch(`${WEB}/`, { headers: { 'accept-language': 'ar-AE,ar;q=0.9' } })).text()
    must(/<html lang="en" dir="ltr">/.test(first), 'the first HTML of / is not lang="en" dir="ltr"')
    await using('en', {}, async (page) => {
      await page.setExtraHTTPHeaders({ 'accept-language': 'ar-AE,ar;q=0.9' })
      await page.setCookie({ name: 'PARAGLIDE_LOCALE', value: 'ar', url: WEB })
      await open(page, '/')
      await page.waitForSelector('[data-demo-accounts]', { timeout: 30_000 })
      await look(page, { lang: 'en' })
      const toggle = await page.$eval('[data-lang-switch]', (a) => ({
        text: a.textContent.trim(),
        href: a.getAttribute('href'),
      }))
      must(
        toggle.text === SWITCH && toggle.href.startsWith('/ar'),
        `switch reads ${toggle.text} → ${toggle.href}`,
      )
    })
    return 'lang=en dir=ltr with Accept-Language ar-AE and a PARAGLIDE_LOCALE=ar cookie'
  })

  await step('Arabic at /ar, right to left', async () => {
    await using('ar', {}, async (page) => {
      await open(page, '/ar/sign-in')
      await page.waitForSelector('[data-demo-accounts]')
      await look(page, { lang: 'ar' })
      const h1 = await page.$eval('h1', (h) => h.textContent)
      must(/[\u0600-\u06FF]/.test(h1), `h1 is ${h1}`)
    })
  })

  // --- Desktop, as a manager -------------------------------------------------------------------------------------
  const desk = await newPage(browser, 'manager')
  const page = desk.page
  const streams = []
  page.on('request', (request) => {
    if (request.resourceType() === 'eventsource') streams.push(request.url())
  })

  await step('demo sign-in as a manager lands on the dashboard', async () => {
    await signIn(page, 'manager')
    await page.waitForFunction(() => document.querySelectorAll('[data-kpis] > *').length >= 4, {
      timeout: 30_000,
    })
    await settle(page)
    await look(page)
  })

  await step('items: search, then an item with its forecast', async () => {
    await open(page, '/items?q=rice')
    await page.waitForSelector('[data-items] a[href*="/items/"]')
    const rows = await page.$$eval('[data-items] tbody tr', (r) => r.length)
    must(rows > 0, 'no rows for "rice"')
    await look(page)
    // The square of the ABC × XYZ table leads here: both classes at once.
    await open(page, '/items?abc=A&xyz=X&filter=in_stock')
    await page.waitForSelector('[data-items] a[href*="/items/"]')
    const both = await manager.get('/api/items?abc=A&xyz=X&filter=in_stock&limit=1')
    must(both.items[0].abc === 'A' && both.items[0].xyz === 'X', 'A and X gives another item')
    await open(page, `/items/${sellItem.id}`)
    await page.waitForSelector('[data-item-stats]')
    await page.waitForSelector('[data-stock]')
    await settle(page)
    const chart = await page.$('[data-forecast-chart]')
    await look(page)
    return `${rows} rows for rice; forecast chart ${chart ? 'drawn' : 'not there (no forecast for this item)'}`
  })

  await step('live: the stream opens straight to the API and shows a change made elsewhere', async () => {
    await open(page, '/live')
    await page.waitForSelector('[data-live-status="live"]', { timeout: 30_000 })
    must(
      streams.some((url) => url.startsWith(`${API}/api/live?ticket=`)),
      `no EventSource to ${API}/api/live (saw ${streams.join(', ') || 'none'})`,
    )
    const draft = await manager.post('/api/purchase-orders', {
      supplierId: offer.supplier.id,
      warehouseId: warehouse.id,
      lines: [{ itemId: offer.item.itemId, qty: Math.max(offer.item.moq, offer.item.packSize) }],
      notes: 'drive: live event',
    })
    await page.waitForFunction(
      (number) => document.querySelector('[data-live-events]')?.textContent.includes(number),
      { timeout: 20_000 },
      draft.number,
    )
    await manager.post(`/api/purchase-orders/${draft.id}/status`, { status: 'cancelled' })
    await look(page)
    return `${draft.number} arrived through ${new URL(streams[0]).origin}`
  })

  await step('purchase order: draft, send, receive at the desk', async () => {
    await open(
      page,
      `/purchase-orders/new?supplier=${offer.supplier.id}&item=${offer.item.itemId}&warehouse=${warehouse.id}`,
    )
    await page.waitForSelector(`[data-po-line="${offer.item.sku}"]`, { timeout: 20_000 })
    await look(page)
    const promised = await page.$eval('[data-po-form-total]', (el) => el.textContent.replace(/[^\d]/g, ''))
    await click(page, '[data-po-save]')
    await page.waitForFunction(() => /\/purchase-orders\/\d+$/.test(location.pathname), { timeout: 20_000 })
    made.po = Number(new URL(page.url()).pathname.split('/').pop())
    const { totalFils } = await manager.get(`/api/purchase-orders/${made.po}`)
    must(Number(promised) === totalFils, `the form said ${promised} fils, the order costs ${totalFils}`)
    await click(page, '[data-po-send]')
    await until(
      'the order to be sent',
      async () => (await manager.get(`/api/purchase-orders/${made.po}`)).status === 'sent',
    )
    await open(page, `/receiving/${made.po}`)
    await page.waitForSelector('[data-receive-form] [data-qty]')
    await look(page)
    await click(page, '[data-receive-submit]')
    const po = await until('the receipt', async () => {
      const row = await manager.get(`/api/purchase-orders/${made.po}`)
      return row.status === 'received' && row.receipts.length > 0 ? row : null
    })
    return `${po.number}: ${po.receipts.length} receipt(s), status ${po.status}`
  })

  await step('customer order: release, pick, pack, ship at the desk', async () => {
    const so = await manager.post('/api/sales-orders', {
      customerId: customer.id,
      warehouseId: warehouse.id,
      lines: [{ itemId: sellItem.id, qty: 2 }],
    })
    made.so = so.id
    await open(page, `/orders/${so.id}`)
    await click(page, '[data-allocate]')
    await page.waitForSelector('[data-confirm-pick]', { timeout: 20_000 })
    await look(page)
    for (let i = 0; i < 10 && (await page.$('[data-confirm-pick]')); i++) {
      await click(page, '[data-confirm-pick]')
      await settle(page)
    }
    await click(page, '[data-pack]')
    await page.waitForSelector('[data-ship]', { timeout: 20_000 })
    await click(page, '[data-ship]')
    const shipped = await until('the shipment', async () => {
      const row = await manager.get(`/api/sales-orders/${so.id}`)
      return row.status === 'shipped' ? row : null
    })
    return `${shipped.number} shipped`
  })

  await step('customer order: cancelled after picking, the goods go back to their bins', async () => {
    const so = await manager.post('/api/sales-orders', {
      customerId: customer.id,
      warehouseId: warehouse.id,
      lines: [{ itemId: sellItem.id, qty: 1 }],
    })
    const totals = async () => {
      const item = await manager.get(`/api/items/${sellItem.id}`)
      return `${item.available} free, ${item.onDispatch} on the dock`
    }
    const before = await totals()
    await manager.post(`/api/sales-orders/${so.id}/allocate`)
    await open(page, `/orders/${so.id}`)
    for (let i = 0; i < 5 && (await page.$('[data-confirm-pick]')); i++) {
      await click(page, '[data-confirm-pick]')
      await settle(page)
    }
    const picked = await totals()
    must(picked !== before, `picked, but still ${picked}`)
    await click(page, '[data-cancel-order]')
    await page.waitForSelector('[data-ask]')
    await look(page)
    await click(page, '[data-ask-yes]')
    await page.waitForSelector('[data-cancel-order]', { hidden: true })
    const { status } = await manager.get(`/api/sales-orders/${so.id}`)
    must(status === 'cancelled', `the order is ${status}`)
    must((await totals()) === before, `before ${before}, now ${await totals()}`)
    return `${so.number}: ${before}, picked: ${picked}, then as before`
  })

  await step('transfer: draft with the item picker, ship, receive', async () => {
    await open(page, '/transfers')
    await click(page, '[data-new-transfer]')
    await page.waitForSelector('[data-transfer-form] select')
    const selects = await page.$$('[data-transfer-form] select')
    await selects[0].select(String(warehouse.id))
    await selects[1].select(String(other.id))
    await page.type('[data-item-picker]', moveItem.sku)
    await page.waitForSelector('[role=option]', { timeout: 15_000 })
    await page.keyboard.press('Enter')
    await page.waitForFunction(
      (sku) => document.querySelector('[data-transfer-form]')?.textContent.includes(sku),
      {},
      moveItem.sku,
    )
    await click(page, '[data-transfer-save]')
    await page.waitForFunction(() => /\/transfers\/\d+$/.test(location.pathname), { timeout: 20_000 })
    made.transfer = Number(new URL(page.url()).pathname.split('/').pop())
    await click(page, '[data-transfer-ship]')
    await page.waitForSelector('[data-transfer-receive]', { timeout: 20_000 })
    const load = () => page.$eval('[data-transfer-load]', (h) => h.textContent.trim())
    const onItsWay = await load()
    await look(page)
    // Somebody says where the goods go: the last bin the API suggests, which stands before the dock.
    const bin = await page.$eval('[data-transfer-bin]', (select) => {
      select.selectedIndex = Math.max(0, select.options.length - 2)
      select.dispatchEvent(new Event('change', { bubbles: true }))
      return select.selectedOptions[0].textContent.trim().split(' ')[0]
    })
    await click(page, '[data-transfer-receive]')
    const transfer = await until('the transfer to arrive', async () => {
      const row = await manager.get(`/api/transfers/${made.transfer}`)
      return row.status === 'received' ? row : null
    })
    // What has arrived is no longer on the road.
    const arrived = await until('the page to say that it arrived', async () => {
      const now = await load()
      return now !== onItsWay ? now : null
    })
    const places = await page.$eval('[data-arrived]', (list) => list.textContent)
    must(places.includes(bin), `sent to ${bin}, the page says ${places.trim().slice(0, 40)}`)
    return `${transfer.number}: ${transfer.fromCode} → ${transfer.toCode} ${bin}, "${onItsWay}", then "${arrived}"`
  })

  await step('serial numbers: chosen for a transfer, then missed in a count', async () => {
    const transfer = await manager.post('/api/transfers', {
      fromWarehouseId: warehouse.id,
      toWarehouseId: other.id,
      lines: [{ itemId: serialItem.id, qty: 2 }],
    })
    await open(page, `/transfers/${transfer.id}`)
    await page.waitForSelector('[data-transfer-serials] textarea')
    const sent = (await page.$eval('[data-transfer-serials] textarea', (t) => t.value)).split(/\s+/)
    must(sent.length === 2, `2 units, but these numbers: ${sent.join(', ')}`)
    // No number, no transfer: the button waits.
    const setNumbers = (value) =>
      page.$eval(
        '[data-transfer-serials] textarea',
        (t, value) => {
          t.value = value
          t.dispatchEvent(new Event('input', { bubbles: true }))
        },
        value,
      )
    await setNumbers('')
    await page.waitForSelector('[data-transfer-ship]:disabled')
    await setNumbers(sent.join('\n'))
    await page.waitForSelector('[data-transfer-ship]:not(:disabled)')
    await look(page)
    await click(page, '[data-transfer-ship]')
    await page.waitForSelector('[data-transfer-receive]', { timeout: 20_000 })
    const load = await page.$eval('[data-transfer-load] + ul', (list) => list.textContent)
    must(
      sent.every((serial) => load.includes(serial)),
      `on the road: ${load.trim()}`,
    )
    await click(page, '[data-transfer-receive]')
    await page.waitForSelector('[data-arrived]', { timeout: 20_000 })

    // A count finds one unit less in every place; the admin says which ones are there.
    const count = await manager.post('/api/counts', {
      warehouseId: warehouse.id,
      reason: 'spot',
      itemIds: [serialItem.id],
      maxLines: 20,
      blind: false,
    })
    for (const line of count.lines)
      await manager.post(`/api/counts/${count.id}/entries`, {
        lineId: line.id,
        countedQty: Math.max(0, line.systemQty - 1),
      })
    await manager.post(`/api/counts/${count.id}/submit`)
    const [first] = (await manager.get(`/api/counts/${count.id}`)).lines.filter(
      (line) => line.expectedSerials.length,
    )
    await using('admin approves', {}, async (admins) => {
      await signIn(admins, 'admin')
      await open(admins, `/counts/${count.id}`)
      await click(admins, `[data-approve="${first.id}"]`)
      await admins.waitForSelector('[data-approve-serials]')
      await look(admins)
      await click(admins, 'button[form=approve-serials]')
      await admins.waitForSelector(`[data-approve="${first.id}"]`, { hidden: true, timeout: 20_000 })
    })
    const missing = first.expectedSerials[first.countedQty]
    const line = (await manager.get(`/api/counts/${count.id}`)).lines.find((x) => x.id === first.id)
    must(['posted', 'approved'].includes(line.status), `the line is ${line.status}`)
    return `${sent.join(', ')} to ${other.code}; ${missing} was missing in ${first.locationCode}`
  })

  await step('cycle count: count above the system, then a manager approves', async () => {
    const count = await manager.post('/api/counts', {
      warehouseId: warehouse.id,
      reason: 'spot',
      itemIds: [sellItem.id],
      maxLines: 3,
      blind: false,
    })
    made.count = count.id
    // The API takes the system quantity when a line is counted, so what is on the shelf now comes from the item.
    const { stock } = await manager.get(`/api/items/${sellItem.id}`)
    const shelf = (line) =>
      stock.find((row) => row.locationId === line.locationId && (row.lotId ?? null) === (line.lotId ?? null))
        ?.onHand ?? 0
    const lines = count.lines.map((line) => ({ ...line, systemQty: shelf(line) }))
    await open(page, `/counts/${count.id}`)
    await page.waitForSelector('[data-count-lines]')
    for (const line of lines) {
      const counted = line.systemQty + Math.max(1, Math.ceil(line.systemQty * 0.06))
      const input = `[data-count-line="${line.id}"] input`
      await page.waitForSelector(input)
      await page.type(input, String(counted))
      await page.keyboard.press('Enter')
      await until('the entry', async () => {
        const now = await manager.get(`/api/counts/${count.id}`)
        return now.lines.find((x) => x.id === line.id)?.countedQty === counted
      })
      await settle(page)
    }
    await click(page, '[data-count-submit]')
    // Nobody approves their own count: the counter sees a note, not the buttons.
    await page.waitForSelector('[data-own-count]', { timeout: 20_000 })
    must(!(await page.$('[data-approve]')), 'the person who counted is offered to approve their own count')
    await look(page)
    await using('second manager', {}, async (other) => {
      await signIn(other, 'admin')
      await open(other, `/counts/${count.id}`)
      await other.waitForSelector('[data-approve]', { timeout: 20_000 })
      for (let i = 0; i < 10 && (await other.$('[data-approve]')); i++) {
        const left = await other.$$eval('[data-approve]', (buttons) => buttons.length)
        await click(other, '[data-approve]')
        await other.waitForFunction(
          (n) => document.querySelectorAll('[data-approve]').length < n,
          { timeout: 20_000 },
          left,
        )
      }
    })
    const closed = await until('the count to close', async () => {
      const row = await manager.get(`/api/counts/${count.id}`)
      return row.status === 'closed' ? row : null
    })
    return `${closed.number}: ${closed.lines.length} line(s) posted`
  })

  await step('cycle count: called off, nothing is posted', async () => {
    const count = await manager.post('/api/counts', {
      warehouseId: warehouse.id,
      reason: 'spot',
      itemIds: [moveItem.id],
      maxLines: 1,
      blind: true,
    })
    await open(page, `/counts/${count.id}`)
    await click(page, '[data-count-cancel]')
    await click(page, '[data-ask-yes]')
    await page.waitForSelector('[data-count-cancel]', { hidden: true })
    const { status } = await manager.get(`/api/counts/${count.id}`)
    must(status === 'cancelled', `the count is ${status}`)
    return count.number
  })

  await step('bin map: open a bin', async () => {
    await open(page, `/map?warehouse=${warehouse.id}`)
    await page.waitForSelector('[data-bin-map] [data-bin]')
    await look(page)
    await click(page, '[data-bin-map] [data-bin]', 3)
    await page.waitForSelector('[data-bin-panel]', { timeout: 15_000 })
  })

  await step('replenishment: a supplier order and a transfer to a store', async () => {
    await open(page, '/replenishment')
    await page.waitForSelector('[data-repl-groups], [data-drafted]', { timeout: 30_000 }).catch(() => {})
    await settle(page)
    await look(page)
    const done = []
    for (const [kind, table, path] of [
      ['purchase', 'purchase-orders', '/purchase-orders/'],
      ['transfer', 'transfers', '/transfers/'],
    ]) {
      if (!(await page.$(`[data-kind=${kind}] [data-draft-one]`))) continue
      await click(page, `[data-kind=${kind}] [data-draft-one]`)
      const link = `[data-drafted] a[href*="${path}"]`
      await page.waitForSelector(link, { timeout: 20_000 })
      const id = await page.$eval(link, (a) => Number(a.getAttribute('href').split('/').pop()))
      const document = await manager.get(`/api/${table}/${id}`)
      must(document.status === 'draft', `${document.number} is ${document.status}`)
      if (kind === 'purchase') must(document.source === 'replenishment', `it comes from ${document.source}`)
      // Leave the demo as it was: these drafts were only made to see the button work.
      if (kind === 'purchase') await manager.post(`/api/${table}/${id}/status`, { status: 'cancelled' })
      else await manager.post(`/api/${table}/${id}/cancel`)
      done.push(document.number)
      await settle(page)
    }
    return done.length ? `${done.join(' and ')}: checked and cancelled again` : 'nothing to order today'
  })

  await step('reports: valuation, ABC × XYZ, expiry, forecast accuracy', async () => {
    for (const [path, hook] of [
      ['/reports/valuation', '[data-valuation]'],
      ['/reports/abc-xyz', '[data-abc-matrix]'],
      ['/reports/expiry', '[data-expiry], [data-expiry-none], main'],
      ['/reports/forecast', '[data-accuracy]'],
    ]) {
      await open(page, path)
      await page.waitForSelector(hook, { timeout: 30_000 })
      await settle(page)
      await look(page)
    }
  })

  await step('Arabic, signed in: the same pages, translated and mirrored', async () => {
    const paths = [
      '/ar',
      '/ar/items',
      `/ar/items/${sellItem.id}`,
      `/ar/purchase-orders/${made.po}`,
      `/ar/orders/${made.so}`,
      `/ar/transfers/${made.transfer}`,
      `/ar/counts/${made.count}`,
      `/ar/map?warehouse=${warehouse.id}`,
      '/ar/replenishment',
      '/ar/reports/valuation',
      '/ar/reports/abc-xyz',
      '/ar/live',
    ]
    for (const path of paths) {
      if (path.includes('/0')) continue
      await open(page, path)
      await page.waitForSelector('h1')
      await settle(page)
      await look(page, { lang: 'ar' })
    }
    // What opens above a page is mirrored as well.
    await open(page, '/ar/replenishment')
    if (await page.$('[data-why]')) {
      await click(page, '[data-why]')
      const text = await page.waitForSelector('[data-why-text]')
      const direction = await text.evaluate((el) => getComputedStyle(el).direction)
      must(direction === 'rtl', `the explanation of a suggestion runs ${direction}`)
    }
    return `${paths.length} pages`
  })

  await step('every desktop page from 390 to 1280 px: nothing runs off the screen', async () => {
    const paths = [
      '/',
      '/items',
      `/items/${sellItem.id}`,
      `/map?warehouse=${warehouse.id}`,
      '/live',
      '/orders',
      `/orders/${made.so}`,
      '/purchase-orders',
      '/purchase-orders/new',
      `/purchase-orders/${made.po}`,
      '/receiving',
      '/transfers',
      `/transfers/${made.transfer}`,
      '/counts',
      `/counts/${made.count}`,
      '/replenishment',
      '/reports/valuation',
      '/reports/abc-xyz',
      '/reports/expiry',
      '/reports/forecast',
      `/ar/orders/${made.so}`,
    ]
    const found = []
    for (const path of paths) {
      await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true })
      await open(page, path)
      await page.waitForSelector('h1')
      await settle(page)
      // On a phone also: big targets and text that can be read.
      const lang = path.startsWith('/ar') ? 'ar' : 'en'
      await look(page, { phone: true, lang }).catch((error) => found.push(error.message))
      for (const width of [768, 1024, 1280]) {
        await page.setViewport({ width, height: 900, isMobile: true, hasTouch: true })
        const over = await page.evaluate((w) => document.documentElement.scrollWidth - w, width)
        if (over > 1) found.push(`${path} is ${over} px wider than a ${width} px screen`)
      }
    }
    await page.setViewport({ width: 1440, height: 900 })
    must(found.length === 0, found.join(' || '))
    return `${paths.length} pages at 4 widths`
  })
  await desk.context.close().catch(() => {})

  // --- Admin -----------------------------------------------------------------------------------------------------
  await step('admin: people and rules', async () => {
    await using('admin', {}, async (page) => {
      await signIn(page, 'admin')
      await open(page, '/settings')
      await page.waitForSelector('[data-users] tbody tr')
      await page.waitForSelector('[data-settings]')
      // The accounts of the demo stay as they are, so that the next visitor can sign in.
      if (demo) await page.waitForSelector('[data-demo-locked]')
      await look(page)
    })
  })

  await step('light and dark: every text can be read (WCAG AA)', async () => {
    const paths = [
      '/',
      '/items',
      `/items/${made.item}`,
      `/map?warehouse=${warehouse.id}`,
      '/live',
      '/orders',
      `/orders/${made.so}`,
      '/purchase-orders',
      `/purchase-orders/${made.po}`,
      '/receiving',
      `/transfers/${made.transfer}`,
      `/counts/${made.count}`,
      '/replenishment',
      '/reports/valuation',
      '/reports/abc-xyz',
      '/reports/expiry',
      '/reports/forecast',
      '/settings',
      '/m',
      '/m/pick',
      '/m/lookup',
    ]
    const found = []
    for (const theme of ['light', 'dark']) {
      await using(theme, {}, async (page) => {
        await page.evaluateOnNewDocument((mode) => localStorage.setItem('mode-watcher-mode', mode), theme)
        const check = async (path) => {
          await settle(page)
          const pale = await paleTexts(page)
          if (pale.length) found.push(`${theme} ${path}: ${pale.slice(0, 4).join(', ')}`)
        }
        await open(page, '/sign-in')
        await page.waitForSelector('[data-demo-accounts]')
        await check('/sign-in')
        await signIn(page, 'admin')
        for (const path of paths) {
          await open(page, path)
          await page.waitForSelector('h1')
          await check(path)
        }
      })
    }
    must(found.length === 0, found.join(' || '))
    return `${paths.length + 1} pages in both themes`
  })

  // --- Phone, offline --------------------------------------------------------------------------------------------
  await step('phone: a pick made offline waits on the phone, then reaches the API', async () => {
    const so = await manager.post('/api/sales-orders', {
      customerId: customer.id,
      warehouseId: warehouse.id,
      lines: [{ itemId: sellItem.id, qty: 1 }],
    })
    await manager.post(`/api/sales-orders/${so.id}/allocate`)
    return using('staff phone', { phone: true }, async (page) => {
      await signIn(page, 'staff', { then: 'h1' })
      await open(page, '/m')
      await page.waitForSelector('[data-phone-warehouse]')
      await page.select('[data-phone-warehouse]', String(warehouse.id))
      await look(page, { phone: true })
      await open(page, '/m/pick')
      await page.waitForSelector('[data-pick-task]', { timeout: 20_000 })
      await look(page, { phone: true })
      const task = Number(await page.$eval('[data-pick-task]', (el) => el.getAttribute('data-pick-task')))
      const queued = async () =>
        (await manager.get(`/api/picks?warehouse=${warehouse.id}`)).some((t) => t.id === task)
      must(await queued(), `task ${task} is not open in the API`)

      await page.setOfflineMode(true)
      await page.waitForFunction(() => !navigator.onLine)
      await click(page, '[data-pick-confirm]')
      await page.waitForFunction(
        (text) => document.querySelector('[data-pick-note]')?.textContent.trim() === text,
        {},
        en.m_saved_offline,
      )
      await page.waitForSelector('[data-sync="waiting"]', { timeout: 10_000 })
      await sleep(1500)
      must(await queued(), 'the pick reached the API while the phone was offline')

      await page.setOfflineMode(false)
      await page.waitForSelector('[data-sync="saved"]', { timeout: 30_000 })
      await until('the pick in the API', async () => !(await queued()))
      const order = await manager.get(`/api/sales-orders/${so.id}`)
      const picked = order.picks?.find((p) => p.id === task)
      return `task ${task} confirmed after reconnecting${picked ? `, ${picked.status}` : ''}`
    })
  })

  await step('phone screens at 390 px', async () => {
    await using('staff phone 2', { phone: true }, async (page) => {
      await signIn(page, 'staff', { then: 'h1' })
      for (const path of ['/m', '/m/pick', '/m/count', '/m/receive', '/m/lookup', '/ar/m/pick']) {
        await open(page, path)
        await page.waitForSelector('h1')
        await settle(page)
        await look(page, { phone: true, lang: path.startsWith('/ar') ? 'ar' : 'en' })
      }
    })
  })

  await step('the ledger still adds up', async () => {
    const check = await admin.get('/api/integrity')
    const wrong = Object.entries(check).filter(([key, value]) => /Mismatches$|Gap/.test(key) && value !== 0)
    must(wrong.length === 0, wrong.map(([k, v]) => `${k}=${v}`).join(', '))
    return `${check.moves} moves, ${check.balances} balances, no mismatches`
  })

  await step('no console errors', async () => {
    must(noise.length === 0, noise.slice(0, 6).join(' | '))
  })
} finally {
  await browser.close().catch(() => {})
}

finish()
