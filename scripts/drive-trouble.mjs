/**
 * What goes wrong on a working day, in Chrome against the built app and the running API: an answer that gets lost,
 * impatient thumbs, a refusal, a phone that changes hands, two tabs, an API that is away, numbers that must agree,
 * and people who may only look. Same set-up as drive.mjs; run both with `pnpm drive`.
 */
import { API, asRole, click, launch, open, settle, signIn, sleep, tab } from './browser.mjs'
import { en, finish, look, must, newPage, step, until, using as usingIn } from './steps.mjs'

const using = (label, options, run) => usingIn(browser, label, options, run)

const manager = await asRole('manager')
const admin = await asRole('admin')
const warehouses = await manager.get('/api/warehouses')
const [warehouse, other] = warehouses
const [customer] = await manager.get('/api/customers')
const free = (item) => item.available
const stocked = (await manager.get(`/api/items?warehouse=${warehouse.id}&limit=200`)).items
  .filter((item) => item.active && !item.trackSerials && free(item) >= 40)
  .sort((a, b) => free(b) - free(a))
const sellItem = stocked[0]

/** A supplier with two items that need no serial numbers. */
async function twoOffers() {
  for (const supplier of (await manager.get('/api/suppliers')).filter((s) => s.active && s.items > 1)) {
    const { items } = await manager.get(`/api/suppliers/${supplier.id}`)
    const plain = items.filter((row) => stocked.some((s) => s.id === row.itemId))
    if (plain.length > 1) return { supplier, offers: plain.slice(0, 2) }
  }
  throw new Error('no supplier sells two items without serial numbers')
}
const { supplier, offers } = await twoOffers()

/** An item whose units have serial numbers. */
const serialItem = [
  ...(await manager.get('/api/items?limit=200&q=kg')).items,
  ...(await manager.get('/api/items?limit=200')).items,
].find((item) => item.trackSerials && item.active)
must(serialItem, 'no item with serial numbers')

/** "AED 1,234.50", as the app writes it. */
const aed = (fils) =>
  new Intl.NumberFormat('en-AE', { style: 'currency', currency: 'AED', minimumFractionDigits: 2 }).format(
    fils / 100,
  )
const plain = (text) => text.replace(/\s+/g, ' ').trim()

/**
 * Lets `decide` answer or drop the requests of a page, as a bad network or a restarting API would. Returns the
 * function that ends it.
 */
async function trouble(page, decide) {
  const handler = async (request) => {
    try {
      if (!(await decide(request))) await request.continue()
    } catch (error) {
      // A page that was closed or left meanwhile is no trouble; anything else would leave the page waiting for ever.
      if (request.isInterceptResolutionHandled()) return
      console.log(`     ${request.method()} ${request.url()}: ${error.message}`)
      await request.continue().catch(() => {})
    }
  }
  await page.setRequestInterception(true)
  page.on('request', handler)
  return async () => {
    page.off('request', handler)
    await page.setRequestInterception(false)
  }
}
const isPick = (request) => request.method() === 'POST' && /\/api\/picks\/\d+\/confirm$/.test(request.url())

/** An order with one pick task that is open, in the first warehouse. */
async function orderToPick() {
  const so = await manager.post('/api/sales-orders', {
    customerId: customer.id,
    warehouseId: warehouse.id,
    lines: [{ itemId: sellItem.id, qty: 1 }],
  })
  return manager.post(`/api/sales-orders/${so.id}/allocate`)
}
const openTasks = async () =>
  (await manager.get(`/api/picks?warehouse=${warehouse.id}`)).map((task) => task.id)

async function pickPage(page) {
  await open(page, '/m')
  await page.waitForSelector('[data-phone-warehouse]')
  await page.select('[data-phone-warehouse]', String(warehouse.id))
  await open(page, '/m/pick')
  await page.waitForSelector('[data-pick-task]', { timeout: 20_000 })
  return Number(await page.$eval('[data-pick-task]', (el) => el.getAttribute('data-pick-task')))
}

/** A finger that taps a button again at the first moment the button lets it, before the page has changed to `next`. */
async function tapTwice(page, selector, next) {
  await page.$eval(selector, (button) => {
    const start = location.pathname
    new MutationObserver(() => {
      if (!button.disabled && location.pathname === start) button.click()
    }).observe(button, { attributeFilter: ['disabled'] })
    button.click()
  })
  await page.waitForFunction(
    (path) => new RegExp(path).test(location.pathname),
    { timeout: 20_000 },
    next.source,
  )
  await sleep(1000)
}

/** The account menu opens on a real pointer, not on element.click(). */
async function signOut(page) {
  await page.waitForSelector('[data-user-menu]')
  await (await page.$('[data-user-menu]')).click()
  const item = await page.waitForSelector(`::-p-xpath(//*[@role="menuitem"][contains(., "${en.sign_out}")])`)
  await item.click()
}
const atSignIn = (page) =>
  page.waitForFunction(() => location.pathname === '/sign-in', { timeout: 15_000, polling: 100 })

const browser = await launch()
try {
  // --- Changes that must be booked once ------------------------------------------------------------------------
  const desk = await newPage(browser, 'manager')
  const page = desk.page
  await signIn(page, 'manager')

  await step(
    'the answer to "save" gets lost: saving again gives the same order, not a second one',
    async () => {
      const orders = async () =>
        (await manager.get(`/api/purchase-orders?supplier=${supplier.id}&limit=1`))[0]?.total ?? 0
      const before = await orders()
      await open(
        page,
        `/purchase-orders/new?supplier=${supplier.id}&item=${offers[0].itemId}&warehouse=${warehouse.id}`,
      )
      await page.waitForSelector(`[data-po-line="${offers[0].sku}"]`, { timeout: 20_000 })
      let lost = false
      const over = await trouble(page, async (request) => {
        if (lost || request.method() !== 'POST' || !request.url().endsWith('/api/purchase-orders'))
          return false
        lost = true
        // It reaches the API, only its answer does not come back.
        const answer = await fetch(request.url(), {
          method: 'POST',
          headers: request.headers(),
          body: await request.fetchPostData(),
        })
        must(answer.ok, `the API said ${answer.status}`)
        await request.abort('connectionreset')
        return true
      })
      await click(page, '[data-po-save]')
      await page.waitForFunction((text) => document.body.innerText.includes(text), {}, en.err_offline)
      must((await orders()) === before + 1, 'the first request did not reach the API')
      await click(page, '[data-po-save]')
      await page.waitForFunction(() => /\/purchase-orders\/\d+$/.test(location.pathname), { timeout: 20_000 })
      await over()
      must((await orders()) === before + 1, `${(await orders()) - before} orders instead of one`)
      const id = Number(new URL(page.url()).pathname.split('/').pop())
      await manager.post(`/api/purchase-orders/${id}/status`, { status: 'cancelled' })
      return 'one draft after two tries'
    },
  )

  await step('a second click on "save" while the page changes makes no second order', async () => {
    const orders = async () =>
      (await manager.get(`/api/purchase-orders?supplier=${supplier.id}&limit=1`))[0]?.total ?? 0
    const before = await orders()
    await open(
      page,
      `/purchase-orders/new?supplier=${supplier.id}&item=${offers[0].itemId}&warehouse=${warehouse.id}`,
    )
    await page.waitForSelector(`[data-po-line="${offers[0].sku}"]`, { timeout: 20_000 })
    await tapTwice(page, '[data-po-save]', /^\/purchase-orders\/\d+$/)
    must((await orders()) === before + 1, `${(await orders()) - before} orders instead of one`)
    const id = Number(new URL(page.url()).pathname.split('/').pop())
    await manager.post(`/api/purchase-orders/${id}/status`, { status: 'cancelled' })
    return 'one draft after two clicks'
  })

  await step('a second click on "start" while the page changes starts no second count', async () => {
    const counts = async () => (await manager.get('/api/counts?limit=200')).map((count) => count.id)
    const before = await counts()
    await open(page, '/counts')
    await click(page, '[data-new-count]')
    await page.waitForSelector('[data-count-save]:not([disabled])')
    await tapTwice(page, '[data-count-save]', /^\/counts\/\d+$/)
    const made = (await counts()).filter((id) => !before.includes(id))
    for (const id of made) await manager.post(`/api/counts/${id}/cancel`)
    must(made.length === 1, `${made.length} counts instead of one`)
    return 'one count after two clicks'
  })

  await step('a double click on "receive" books one receipt', async () => {
    const po = await manager.post('/api/purchase-orders', {
      supplierId: supplier.id,
      warehouseId: warehouse.id,
      lines: offers.map((o) => ({ itemId: o.itemId, qty: Math.max(o.moq, o.packSize) })),
    })
    await manager.post(`/api/purchase-orders/${po.id}/status`, { status: 'sent' })
    await open(page, `/receiving/${po.id}`)
    await page.waitForSelector('[data-receive-form] [data-qty]')
    await page.$eval('[data-receive-submit]', (button) => {
      button.click()
      button.click()
    })
    const received = await until('the receipt', async () => {
      const row = await manager.get(`/api/purchase-orders/${po.id}`)
      return row.status === 'received' ? row : null
    })
    const numbers = new Set(received.receipts.map((r) => r.number))
    must(numbers.size === 1, `receipts: ${[...numbers].join(', ')}`)
    // One receipt, two lines: both are on the page of the order.
    await open(page, `/purchase-orders/${po.id}`)
    const text = await page
      .waitForSelector('[data-po-receipts]')
      .then((table) => table.evaluate((el) => el.innerText))
    for (const o of offers) must(text.includes(o.name), `${o.name} is not in the receipts of the page`)
    await look(page)
    return `${received.number}: ${[...numbers][0]} with ${received.receipts.length} lines`
  })

  await step('a second click after a part has arrived does not book the rest', async () => {
    const [offer] = offers
    const po = await manager.post('/api/purchase-orders', {
      supplierId: supplier.id,
      warehouseId: warehouse.id,
      lines: [{ itemId: offer.itemId, qty: 2 * Math.max(offer.moq, offer.packSize) }],
    })
    await manager.post(`/api/purchase-orders/${po.id}/status`, { status: 'sent' })
    const received = async () => (await manager.get(`/api/purchase-orders/${po.id}`)).lines[0].qtyReceived
    await open(page, `/receiving/${po.id}`)
    await page.waitForSelector('[data-receive-form] [data-qty]')
    await page.$eval('[data-receive-form] [data-qty]', (input) => {
      input.value = '1'
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await page.$eval('[data-receive-submit]', (button) => {
      new MutationObserver(() => {
        if (!button.disabled) button.click()
      }).observe(button, { attributeFilter: ['disabled'] })
      button.click()
    })
    await until('the first part', async () => (await received()) > 0)
    await sleep(1500)
    must((await received()) === 1, `${await received()} booked instead of 1`)
    return `${po.number}: 1 booked, the rest is still open`
  })

  // --- Numbers that must agree ---------------------------------------------------------------------------------
  await step('the same number everywhere: dashboard, lists and documents against the API', async () => {
    const dashboard = await manager.get('/api/dashboard')
    await open(page, '/')
    await page.waitForSelector('[data-kpis]')
    await page.waitForFunction(() => document.querySelectorAll('[data-today] .num').length === 4)
    const tiles = await page.$$eval('[data-today]', (links) =>
      Object.fromEntries(links.map((a) => [a.dataset.today, a.querySelector('.num').textContent.trim()])),
    )
    const expected = {
      '/replenishment': dashboard.belowReorderCount,
      '/counts': dashboard.documents.awaitingApproval,
      '/reports/expiry': dashboard.expiringCount,
      '/orders': dashboard.documents.openPicks,
    }
    for (const [path, count] of Object.entries(expected))
      must(
        tiles[path] === count.toLocaleString('en-AE'),
        `${path} shows ${tiles[path]}, the API says ${count}`,
      )

    let compared = 4
    const rowsOf = async (path, table) => {
      await open(page, path)
      await page.waitForSelector(`${table} tbody tr`)
      return page.$$eval(`${table} tbody tr`, (rows) =>
        rows
          .slice(0, 5)
          .map((row) => ({ id: row.querySelector('a').href.split('/').pop(), text: row.innerText })),
      )
    }
    for (const row of await rowsOf('/purchase-orders', '[data-po-list]')) {
      const po = await manager.get(`/api/purchase-orders/${row.id}`)
      must(
        plain(row.text).includes(plain(aed(po.totalFils))),
        `${po.number}: the list does not say ${aed(po.totalFils)}`,
      )
      compared++
    }
    for (const row of await rowsOf('/orders', '[data-orders]')) {
      const so = await manager.get(`/api/sales-orders/${row.id}`)
      must(
        plain(row.text).includes(plain(aed(so.totalFils))),
        `${so.number}: the list does not say ${aed(so.totalFils)}`,
      )
      compared++
    }
    const valuation = await manager.get('/api/reports/valuation')
    await open(page, '/reports/valuation')
    await page.waitForSelector('[data-valuation]')
    const shown = plain(await page.$eval('[data-valuation]', (el) => el.innerText))
    must(
      shown.includes(plain(aed(valuation.totalFils))),
      `the valuation does not say ${aed(valuation.totalFils)}`,
    )
    const units = await manager.get(`/api/items/${serialItem.id}`)
    await open(page, `/items/${serialItem.id}`)
    const heading = await (await page.waitForSelector('[data-serials] h3')).evaluate((h) => h.textContent)
    const inStock = (units.onHand + units.inTransit).toLocaleString('en-AE')
    must(
      heading.includes(inStock),
      `"${heading.trim()}" on the page of ${serialItem.sku}, ${inStock} in the API`,
    )
    return `${compared + 2} numbers`
  })

  await step('a lot that expires in two warehouses is two lines on the dashboard', async () => {
    let lot
    let lines = 0
    const over = await trouble(page, async (request) => {
      if (!request.url().endsWith('/api/dashboard')) return false
      const answer = await (await fetch(request.url(), { headers: request.headers() })).json()
      ;[lot] = answer.expiring
      const second = warehouses.find((w) => w.id !== lot.warehouseId)
      answer.expiring.unshift({ ...lot, warehouseId: second.id, warehouseCode: second.code })
      lines = answer.expiring.filter((row) => row.itemId === lot.itemId).length
      await request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(answer) })
      return true
    })
    await open(page, '/')
    await page.waitForSelector('[data-kpis]')
    await over()
    const shown = await page.$$eval(
      `main a[href="/items/${lot.itemId}"]`,
      (links, name) => links.filter((a) => a.textContent.trim() === name).length,
      lot.name,
    )
    must(shown === lines, `${shown} lines instead of ${lines} for ${lot.name}`)
    return `${lot.lotCode ?? lot.name}: ${lines}`
  })

  await step('another warehouse starts a list at its first page', async () => {
    await open(page, '/orders?status=shipped&offset=50')
    await page.waitForSelector('[data-orders] tbody tr')
    await page.select('header select', String(warehouse.id))
    await page.waitForFunction(() => !location.search.includes('offset'))
    await settle(page)
    // What was shipped before the demo began is part of this list.
    const [first] = await manager.get(
      `/api/sales-orders?status=shipped&simulated=true&warehouse=${warehouse.id}&limit=1`,
    )
    const shown = await page.$eval('[data-orders] tbody a', (a) => a.textContent.trim())
    await page.select('header select', '')
    must(shown === first.number, `the list starts with ${shown}, not with ${first.number}`)
  })

  await step('from one item to the next: the last one never stands under the new address', async () => {
    const [first, second] = stocked
    await open(page, `/items/${first.id}`)
    await page.waitForSelector('[data-item-stats]')
    const name = await page.$eval('h1', (h) => h.textContent)
    const over = await trouble(page, async (request) => {
      if (!request.url().endsWith(`/api/items/${second.id}`)) return false
      await sleep(1500)
      return false
    })
    // A link inside the app, as the search palette makes one.
    await page.evaluate((id) => {
      const link = document.createElement('a')
      link.href = `/items/${id}`
      document.querySelector('main').append(link)
      link.click()
    }, second.id)
    await page.waitForFunction((id) => location.pathname === `/items/${id}`, {}, second.id)
    const between = await page.evaluate(() => document.querySelector('h1')?.textContent ?? '')
    must(between !== name, `"${name}" is still there while the next item loads`)
    await page.waitForFunction(
      (last) => document.querySelector('h1') && document.querySelector('h1').textContent !== last,
      {},
      name,
    )
    await over()
  })

  await step('of two answers the one that was asked for last stays, also when it comes first', async () => {
    const [slow, fast] = (await manager.get('/api/suppliers')).filter((s) => s.active && s.items > 0)
    await open(page, '/purchase-orders/new')
    await page.waitForSelector('[data-po-supplier]')
    let late = false
    const over = await trouble(page, async (request) => {
      if (!request.url().endsWith(`/api/suppliers/${slow.id}`)) return false
      await sleep(1200)
      late = true
      return false
    })
    await page.select('[data-po-supplier]', String(slow.id))
    await page.select('[data-po-supplier]', String(fast.id))
    await until('the late answer', () => late)
    await settle(page)
    await over()
    const offered = await page.$$eval('[data-po-add] option', (options) =>
      options.map((o) => Number(o.value)).filter(Boolean),
    )
    const sold = (await manager.get(`/api/suppliers/${fast.id}`)).items.map((row) => row.itemId)
    must(
      offered.length === sold.length && offered.every((id) => sold.includes(id)),
      `the items on offer are not those of ${fast.name}`,
    )
    return `${offered.length} items of ${fast.name}`
  })

  await step('a unit with a serial number is moved by its number', async () => {
    const item = serialItem
    const { bins } = await manager.get(`/api/warehouses/${warehouse.id}`)
    const [from, to] = bins.filter((b) => b.purpose === 'storage' && b.storage === item.storage && !b.blocked)
    const serial = `DRV${Date.now().toString(36).toUpperCase()}`
    await manager.post('/api/stock/moves', {
      kind: 'adjust_in',
      itemId: item.id,
      toLocationId: from.id,
      qty: 1,
      serials: [serial],
      note: 'drive: a unit to move',
    })
    const place = async () => (await manager.get(`/api/lookup?code=${serial}`)).serial?.locationCode
    must((await place()) === from.code, `${serial} is at ${await place()}`)
    await open(page, `/items/${item.id}`)
    await click(page, '[data-move-stock]')
    await page.waitForSelector('[data-move-from]')
    const option = await page.$$eval(
      '[data-move-from] option',
      (options, code) => options.find((o) => o.textContent.includes(code))?.value,
      from.code,
    )
    must(option, `${from.code} is not offered as a source`)
    await page.select('[data-move-from]', option)
    await page.type('#move-stock input[placeholder^="JAFZ"]', to.code)
    await page.waitForSelector('[data-move-serials]')
    if (await page.$('textarea[data-move-serials]')) await page.type('textarea[data-move-serials]', serial)
    else await click(page, `[data-move-serials] input[value="${serial}"]`)
    await click(page, 'button[form="move-stock"]')
    await until('the unit in its new bin', async () => (await place()) === to.code)
    await manager.post('/api/stock/moves', {
      kind: 'scrap',
      itemId: item.id,
      fromLocationId: to.id,
      qty: 1,
      serials: [serial],
      note: 'drive: tidying up',
    })
    return `${item.sku} ${serial}: ${from.code} → ${to.code}`
  })

  await step('counted numbers that were typed and not saved stop the count from being sent in', async () => {
    const count = await manager.post('/api/counts', {
      warehouseId: warehouse.id,
      reason: 'spot',
      itemIds: [stocked[2].id, stocked[3].id],
      maxLines: 5,
      blind: true,
    })
    await open(page, `/counts/${count.id}`)
    await page.waitForSelector('[data-count-lines]')
    const inputs = await page.$$('[data-count-lines] tbody input')
    must(inputs.length >= 2, `${inputs.length} line(s) to count`)
    await inputs[0].type('5')
    await page.keyboard.press('Enter')
    await until('the first entry', async () =>
      (await manager.get(`/api/counts/${count.id}`)).lines.some((line) => line.countedQty === 5),
    )
    await settle(page)
    await (await page.$$('[data-count-lines] tbody input'))[1].type('7')
    await click(page, '[data-count-submit]')
    await sleep(1500)
    must(
      (await manager.get(`/api/counts/${count.id}`)).status === 'open',
      'the count was sent in without the 7',
    )
    // Its places are free again for the next run.
    await manager.post(`/api/counts/${count.id}/cancel`)
    return `${count.number} stayed open`
  })

  await step('a printed purchase order is the document alone, dark on white, also from the dark theme', () =>
    using('paper', {}, async (page) => {
      const [{ id, number }] = await manager.get('/api/purchase-orders?limit=1')
      await signIn(page, 'manager')
      await page.evaluate(() => localStorage.setItem('mode-watcher-mode', 'dark'))
      await open(page, `/purchase-orders/${id}`)
      await page.waitForSelector('[data-po-total]')
      must(await page.$('html.dark'), 'the page is not dark')
      await page.emulateMediaType('print')
      const paper = await page.evaluate(() => {
        window.dispatchEvent(new Event('beforeprint'))
        const shown = (selector) =>
          [...document.querySelectorAll(selector)].filter((el) => el.getClientRects().length > 0)
        const { backgroundColor, color } = getComputedStyle(document.body)
        return {
          around: shown('aside, main button, [data-user-menu], [data-sync]').length,
          head: shown('[data-paper-head]')[0]?.innerText ?? '',
          total: shown('[data-po-total]').length,
          backgroundColor,
          lightness: Number(color.match(/oklch\(([\d.]+)/)?.[1]),
        }
      })
      must(paper.around === 0, `${paper.around} controls are printed`)
      must(paper.total === 1, 'the total is not printed')
      must(paper.head.includes(en.company) && /by \w+/.test(paper.head), `the head says "${paper.head}"`)
      must(paper.backgroundColor === 'rgb(255, 255, 255)', `the paper is ${paper.backgroundColor}`)
      must(paper.lightness < 0.4, `the ink is as light as ${paper.lightness}`)
      return number
    }),
  )

  await step('a printed chart fits the place it has on the sheet, whatever the screen was', () =>
    using('chart on paper', {}, async (page) => {
      await signIn(page, 'manager')
      const sizes = []
      for (const path of ['/reports/valuation', `/items/${sellItem.id}`]) {
        await open(page, path)
        await page.waitForSelector('figure svg[width]')
        await settle(page)
        await page.emulateMediaType('print')
        // In one go: the browser draws the sheet before the chart can measure its new place.
        const { place, charts } = await page.evaluate(() => {
          const size = (el) => [el.getBoundingClientRect().width, el.getBoundingClientRect().height]
          window.dispatchEvent(new Event('beforeprint'))
          const figure = document.querySelector('figure')
          Object.assign(figure.style, { width: '480px', height: '240px', flex: 'none' })
          return { place: size(figure), charts: [...figure.querySelectorAll('svg[data-paper]')].map(size) }
        })
        await page.emulateMediaType('screen')
        must(charts.length > 0, `no chart is made ready for paper on ${path}`)
        for (const [width, height] of charts) {
          sizes.push(`${Math.round(width)} × ${Math.round(height)}`)
          must(
            width <= place[0] + 1 && height <= place[1] + 1,
            `${path}: ${width} × ${height} px in a place of ${place.join(' × ')}`,
          )
        }
      }
      return sizes.join(', ')
    }),
  )

  await step('a printed purchase order shows its last column in both languages', () =>
    using('columns on paper', {}, async (page) => {
      const orders = await manager.get('/api/purchase-orders?limit=50')
      const { id, number } = orders.reduce((a, b) => (b.totalFils > a.totalFils ? b : a))
      await signIn(page, 'manager')
      // A4 less the margins that Chrome prints with.
      await page.setViewport({ width: 718, height: 1000 })
      await page.emulateMediaType('print')
      for (const prefix of ['', '/ar']) {
        await open(page, `${prefix}/purchase-orders/${id}`)
        await page.waitForSelector('[data-po-lines] tbody tr')
        await settle(page)
        const { table, sheet } = await page.evaluate(() => {
          const table = document.querySelector('[data-po-lines]')
          return { table: table.scrollWidth, sheet: table.parentElement.clientWidth }
        })
        must(table <= sheet + 1, `${number}${prefix}: the lines are ${table} px wide on ${sheet}`)
      }
      return number
    }),
  )

  await step('the keyboard gets past the menu, and shortcuts rest while a dialog is open', async () => {
    await open(page, '/')
    await page.waitForSelector('[data-kpis]')
    await page.keyboard.press('Tab')
    const first = await page.evaluate(() => document.activeElement?.getAttribute('href'))
    must(first === '#main', `the first stop is ${first}`)
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => document.activeElement?.id === 'main', { timeout: 5_000 })
    await page.keyboard.type('?')
    await page.waitForSelector('[role=dialog]')
    await page.keyboard.type('gi')
    await sleep(600)
    must(new URL(page.url()).pathname === '/', 'a shortcut worked behind the dialog')
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('[role=dialog]'))
    await page.keyboard.type('gi')
    await page.waitForFunction(() => location.pathname === '/items', { timeout: 5_000 })
  })
  await desk.context.close()

  await step(
    'settings: news from the warehouse leave a half-typed number alone, a refused role goes back',
    async () => {
      await using('admin', {}, async (page) => {
        await signIn(page, 'admin')
        await open(page, '/settings')
        const field = await page.waitForSelector('[data-settings] input')
        await field.evaluate((el) => el.select())
        await field.type('7.5')
        const again = page.waitForResponse(
          (r) => r.url().endsWith('/api/settings') && r.request().method() === 'GET',
          { timeout: 20_000 },
        )
        const so = await orderToPick()
        await manager.post(`/api/sales-orders/${so.id}/cancel`)
        await again
        await settle(page)
        const typed = await field.evaluate((el) => el.value)
        must(typed === '7.5', `7.5 was typed, now the page says ${typed}`)

        const reason = 'There must be one admin.'
        const over = await trouble(page, (request) => {
          if (request.method() !== 'PUT' || !request.url().includes('/api/users/')) return false
          const body = JSON.stringify({ title: 'Conflict', status: 409, code: 'last_admin', detail: reason })
          return request
            .respond({ status: 409, contentType: 'application/problem+json', body })
            .then(() => true)
        })
        const role = await page.waitForSelector('[data-users] select:not(:disabled)')
        const before = await role.evaluate((el) => el.value)
        await role.select(before === 'viewer' ? 'staff' : 'viewer')
        await page.waitForFunction((text) => document.body.innerText.includes(text), {}, reason)
        const now = await role.evaluate((el) => el.value)
        await over()
        must(now === before, `the page says ${now}, the person is still ${before}`)
      })
    },
  )

  // --- The session ---------------------------------------------------------------------------------------------
  await step('signing out in one tab ends the other one too', async () => {
    await using('two tabs', {}, async (one) => {
      await signIn(one, 'manager')
      const two = await tab(one.browserContext())
      await open(two, '/items')
      await two.waitForSelector('[data-items]')
      await one.bringToFront()
      await signOut(one)
      await atSignIn(one)
      await atSignIn(two)
    })
  })

  await step(
    'an API that does not answer for a while signs nobody out; two quick reloads neither',
    async () => {
      await using('away', {}, async (page) => {
        await signIn(page, 'manager')
        const over = await trouble(page, (request) => {
          if (!request.url().endsWith('/api/auth/refresh')) return false
          return request
            .respond({ status: 502, contentType: 'text/plain', body: 'Bad gateway' })
            .then(() => true)
        })
        await page.reload({ waitUntil: 'networkidle2' })
        must(new URL(page.url()).pathname === '/', `went to ${page.url()}`)
        must(
          (await page.$eval('h1', (h) => h.textContent)).trim() === en.error_load,
          'no message that it is away',
        )
        await over()
        const again = await page.waitForSelector(`::-p-xpath(//button[contains(., "${en.try_again}")])`)
        await again.click()
        await page.waitForSelector('[data-kpis]', { timeout: 30_000 })

        await page.evaluate(() => setTimeout(() => location.reload(), 0))
        await sleep(60)
        await page.reload({ waitUntil: 'networkidle2' }).catch(() => {})
        await page.waitForSelector('[data-kpis]', { timeout: 30_000 })
      })
    },
  )

  await step('the sign-in page says that the API is away, and goes on when it is back', async () => {
    await using('no API', {}, async (page) => {
      const over = await trouble(page, (request) =>
        new URL(request.url()).pathname.startsWith('/api/')
          ? request.respond({ status: 502, contentType: 'text/plain', body: 'Bad gateway' }).then(() => true)
          : false,
      )
      await open(page, '/sign-in')
      await page.waitForSelector('[data-unreachable]')
      await look(page)
      await over()
      await click(page, '[data-unreachable] button')
      await page.waitForSelector('[data-demo-accounts]')
    })
  })

  await step('a page that was left ends its live stream, and gets a new one when it comes back', async () => {
    return using('streams', {}, async (page) => {
      await page.evaluateOnNewDocument(() => {
        window.streams = []
        window.EventSource = class extends window.EventSource {
          constructor(url) {
            super(url)
            window.streams.push(this)
          }
        }
        addEventListener('pageshow', (event) => (window.cameBack = event.persisted))
      })
      await signIn(page, 'manager')
      // A browser opens six connections to one server: if the pages that were left kept theirs, the seventh page
      // would have to wait.
      const paths = ['/items', '/orders', '/counts', '/map', '/receiving', '/transfers', '/live', '/items']
      for (const path of paths) {
        await open(page, path)
        await page.waitForSelector('[data-live="live"]', { timeout: 5_000 })
      }
      await page.goBack()
      const states = await until('the stream of the page that came back', () =>
        page.evaluate(() => {
          const all = window.streams.map((stream) => stream.readyState)
          return all.at(-1) === EventSource.OPEN ? all.join() : null
        }),
      )
      const cameBack = await page.evaluate(() => window.cameBack)
      const [OPEN, CLOSED] = [1, 2]
      const expected = cameBack ? `${CLOSED},${OPEN}` : String(OPEN)
      must(states === expected, `streams of the page: ${states} instead of ${expected}`)
      return `${paths.length + 1} pages, ${cameBack ? 'the last one from the memory of the browser' : 'none kept'}`
    })
  })

  // --- The phone -----------------------------------------------------------------------------------------------
  await step('phone: two taps on "confirm" pick once', async () => {
    await orderToPick()
    return using('impatient', { phone: true }, async (page) => {
      await signIn(page, 'staff', { then: 'h1' })
      const task = await pickPage(page)
      const before = await openTasks()
      const sent = []
      page.on('request', (request) => isPick(request) && sent.push(request.url()))
      await page.$eval('[data-pick-confirm]', (button) => {
        button.click()
        button.click()
      })
      const after = await until('the pick', async () => {
        const now = await openTasks()
        return now.includes(task) ? null : now
      })
      await sleep(1500)
      must(sent.length === 1, `${sent.length} requests`)
      must(before.length - after.length === 1, `${before.length - after.length} tasks are gone`)
      return `task ${task}: one request, one task less`
    })
  })

  await step(
    'phone: a refused pick comes back with the reason, and goes when it is tried again',
    async () => {
      await orderToPick()
      return using('refused', { phone: true }, async (page) => {
        await signIn(page, 'staff', { then: 'h1' })
        const task = await pickPage(page)
        const reason = 'Bin is blocked: rack upright damaged.'
        const over = await trouble(page, (request) => {
          if (!isPick(request)) return false
          const body = JSON.stringify({
            title: 'Conflict',
            status: 409,
            code: 'location_blocked',
            detail: reason,
          })
          return request
            .respond({ status: 409, contentType: 'application/problem+json', body })
            .then(() => true)
        })
        await click(page, '[data-pick-confirm]')
        await page.waitForSelector('[data-sync="failed"]', { timeout: 15_000 })
        // The task is open again: in the card, or in the list when the next one took the card meanwhile.
        await page.waitForSelector(`[data-pick-task="${task}"], [data-pick-next="${task}"]`, {
          timeout: 5_000,
        })
        if (!(await page.$(`[data-pick-task="${task}"]`))) await click(page, `[data-pick-next="${task}"]`)
        const card = await page.waitForSelector(`[data-pick-task="${task}"]`, { timeout: 5_000 })
        must((await card.evaluate((el) => el.innerText)).includes(reason), 'the task does not say why')
        await click(page, '[data-sync]')
        await page.waitForSelector('[data-outbox]')
        must(
          (await page.$eval('[data-outbox]', (el) => el.innerText)).includes(reason),
          'the reason is not shown',
        )
        await look(page, { phone: true })
        await over()
        await click(page, '[data-outbox] button')
        await page.waitForSelector('[data-sync="saved"]', { timeout: 20_000 })
        must(!(await openTasks()).includes(task), `task ${task} is still open in the API`)
        return `task ${task}`
      })
    },
  )

  await step('phone: a delivery in two parts leaves the right rest each time', async () => {
    const [offer] = offers
    const pack = Math.max(offer.moq, offer.packSize)
    const total = pack < 3 ? pack * 3 : pack
    const po = await manager.post('/api/purchase-orders', {
      supplierId: supplier.id,
      warehouseId: warehouse.id,
      lines: [{ itemId: offer.itemId, qty: total }],
    })
    await manager.post(`/api/purchase-orders/${po.id}/status`, { status: 'sent' })
    return using('delivery', { phone: true }, async (page) => {
      await signIn(page, 'staff', { then: 'h1' })
      await open(page, `/m/receive?id=${po.id}`)
      const received = async () => (await manager.get(`/api/purchase-orders/${po.id}`)).lines[0].qtyReceived
      const rest = () => page.$eval('[data-phone-lines] button', (line) => line.innerText.split('\n').pop())
      await click(page, '[data-phone-lines] button')
      await page.waitForSelector('[data-phone-receive] input[type=number]')
      await page.$eval('[data-phone-receive] input[type=number]', (input) => {
        input.value = '1'
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })
      await click(page, '[data-phone-receive-submit]')
      await until('the first part', async () => (await received()) === 1)
      await page.waitForSelector('[data-sync="saved"]', { timeout: 15_000 })
      await settle(page)
      await sleep(1500)
      must((await rest()) === (total - 1).toLocaleString('en-AE'), `${await rest()} left after 1 of ${total}`)
      await click(page, '[data-phone-lines] button')
      const offered = await page.waitForSelector('[data-phone-receive] input[type=number]')
      must(
        (await offered.evaluate((input) => input.value)) === String(total - 1),
        'the form does not offer the rest',
      )
      await look(page, { phone: true })
      await click(page, '[data-phone-receive-submit]')
      await until('the second part', async () => (await received()) === total)
      await page.waitForFunction(
        (done) => document.querySelector('[data-phone-lines] button')?.innerText.includes(done),
        {},
        en.done,
      )
      return `${po.number}: 1 and ${total - 1} of ${total}`
    })
  })

  await step('phone: what one person left waiting is not sent under the name of the next', async () => {
    await orderToPick()
    return using('changing hands', { phone: true }, async (page) => {
      await signIn(page, 'staff', { then: 'h1' })
      const task = await pickPage(page)
      const over = await trouble(page, (request) =>
        isPick(request) ? request.abort('internetdisconnected').then(() => true) : false,
      )
      await click(page, '[data-pick-confirm]')
      await page.waitForSelector('[data-sync="waiting"]', { timeout: 15_000 })
      await open(page, '/')
      await signOut(page)
      await atSignIn(page)
      await over()

      await signIn(page, 'manager', { then: 'h1' })
      await open(page, '/m')
      await page.waitForSelector('[data-sync="saved"]', { timeout: 15_000 })
      await click(page, '[data-sync]')
      await page.waitForSelector('[data-outbox-others]', { timeout: 10_000 })
      await sleep(2000)
      must((await openTasks()).includes(task), 'the pick went out with the session of the manager')
      await open(page, '/')
      await signOut(page)
      await atSignIn(page)

      await signIn(page, 'staff', { then: 'h1' })
      await open(page, '/m')
      await until('the pick of the first person', async () => !(await openTasks()).includes(task), 30_000)
      return `task ${task} waited for its person`
    })
  })

  await step('phone: without a connection every screen opens, and what was picked stays picked', async () => {
    await orderToPick()
    return using('no connection', { phone: true }, async (page) => {
      await signIn(page, 'staff', { then: 'h1' })
      await open(page, '/m')
      await page.waitForSelector('[data-phone-warehouse]')
      await page.select('[data-phone-warehouse]', String(warehouse.id))
      await settle(page)
      await page.setOfflineMode(true)
      await page.waitForFunction(() => !navigator.onLine)

      const tap = async (path) => {
        await click(page, `nav a[href="${path}"]`)
        await page.waitForFunction((to) => location.pathname === to, { timeout: 10_000 }, path)
        await page.waitForSelector('[data-old-list]', { timeout: 10_000 })
      }
      // None of these was opened before: the start screen asked for the same lists.
      await tap('/m/pick')
      await look(page, { phone: true })
      const task = Number(await page.$eval('[data-pick-task]', (el) => el.getAttribute('data-pick-task')))
      await click(page, '[data-pick-confirm]')
      await page.waitForSelector('[data-sync="waiting"]', { timeout: 10_000 })
      await tap('/m/count')
      await tap('/m/receive')
      await tap('/m/pick')
      must(
        !(await page.$(`[data-pick-task="${task}"], [data-pick-next="${task}"]`)),
        'the pick that waits is offered again',
      )
      must((await openTasks()).includes(task), 'the pick reached the API without a connection')

      await page.setOfflineMode(false)
      await page.waitForSelector('[data-sync="saved"]', { timeout: 30_000 })
      await page.waitForFunction(() => !document.querySelector('[data-old-list]'), { timeout: 20_000 })
      must(!(await openTasks()).includes(task), `task ${task} is still open in the API`)
      return `task ${task}`
    })
  })

  await step('phone: an open count shows the warehouse it belongs to', async () => {
    const items = (await manager.get(`/api/items?warehouse=${other.id}&limit=50`)).items
    const count = await manager.post('/api/counts', {
      warehouseId: other.id,
      reason: 'spot',
      itemIds: items
        .filter((i) => i.available > 0 && !i.trackSerials)
        .slice(0, 2)
        .map((i) => i.id),
      maxLines: 2,
      blind: true,
    })
    await using('other warehouse', { phone: true }, async (page) => {
      await signIn(page, 'staff', { then: 'h1' })
      await pickPage(page)
      await open(page, `/m/count?id=${count.id}`)
      await page.waitForSelector('[data-phone-count-lines]', { timeout: 20_000 })
      const shown = await page.$eval('[data-phone-warehouse]', (select) => select.value)
      must(shown === String(other.id), `the bar says warehouse ${shown}, the count is in ${other.id}`)
      await look(page, { phone: true })
    })
    await manager.post(`/api/counts/${count.id}/cancel`)
    return `${count.number} in ${other.code}`
  })

  // --- Rights --------------------------------------------------------------------------------------------------
  await step('people only get the buttons that the API accepts from them', async () => {
    const [draft] = await manager.get('/api/purchase-orders?status=draft&limit=1')
    const [sent] = await manager.get('/api/purchase-orders?status=sent,partial&limit=1')
    const [review] = await manager.get('/api/counts?status=review&limit=1')
    const [openCount] = await manager.get('/api/counts?status=open&limit=1')
    const so = await orderToPick()
    const changes = {
      '/purchase-orders': ['[data-new-po]'],
      ...(draft && { [`/purchase-orders/${draft.id}`]: ['[data-po-send]'] }),
      '/transfers': ['[data-new-transfer]'],
      '/counts': ['[data-new-count]'],
      ...(review && { [`/counts/${review.id}`]: ['[data-approve]', '[data-reject]'] }),
      '/replenishment': ['[data-draft-one]', '[data-draft-all]', '[data-draft-picked]'],
      '/reports/forecast': ['[data-run-forecast]'],
      // What the floor may do as well:
      ...(sent && { [`/receiving/${sent.id}`]: ['[data-receive-submit]'] }),
      [`/orders/${so.id}`]: ['[data-confirm-pick]', '[data-allocate]', '[data-pack]', '[data-ship]'],
      [`/items/${sellItem.id}`]: ['[data-move-stock]'],
      ...(openCount && { [`/counts/${openCount.id}`]: ['[data-count-submit]', '[data-count-lines] input'] }),
    }
    const floor = new Set(['[data-receive-submit]', '[data-confirm-pick]', '[data-allocate]', '[data-pack]'])
    for (const hook of [
      '[data-ship]',
      '[data-move-stock]',
      '[data-count-submit]',
      '[data-count-lines] input',
    ])
      floor.add(hook)
    const wrong = []
    for (const role of ['viewer', 'staff']) {
      await using(role, {}, async (page) => {
        await signIn(page, role, { then: 'h1' })
        for (const [path, hooks] of Object.entries(changes)) {
          await open(page, path)
          await page.waitForSelector('h1')
          await settle(page)
          for (const hook of hooks) {
            const there = (await page.$(hook)) !== null
            if (there && !(role === 'staff' && floor.has(hook))) wrong.push(`${role} sees ${hook} on ${path}`)
          }
        }
        await open(page, '/settings')
        await settle(page)
        if (await page.$('[data-users]')) wrong.push(`${role} sees the people of the company`)
      })
    }
    must(wrong.length === 0, wrong.join('; '))
    return `${Object.keys(changes).length + 1} pages as viewer and as staff`
  })

  await step('the ledger still adds up', async () => {
    const check = await admin.get('/api/integrity')
    const bad = Object.entries(check).filter(([key, value]) => /Mismatches$|Gap/.test(key) && value !== 0)
    must(bad.length === 0, bad.map(([k, v]) => `${k}=${v}`).join(', '))
    return `${check.moves} moves at ${API}`
  })
} finally {
  await browser.close().catch(() => {})
}

finish()
