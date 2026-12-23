/**
 * Takes the pictures of the README from the built app and the running API with its demo data:
 *
 *   makhzan-api on :4015, then  PUBLIC_API_URL=http://localhost:4015 pnpm build && pnpm preview,  then  pnpm screenshots
 *
 * Desktop pictures are 1440 px wide. The phone screens are taken at 390 px and set side by side on a 1440 px canvas.
 */
import { mkdir } from 'node:fs/promises'
import sharp from 'sharp'
import { asRole, launch, open, settle, signIn, sleep, tab } from './browser.mjs'

const FOLDER = 'docs/screenshots'
const SKU = process.env.SHOT_SKU ?? 'DRY-LAB-2L' // Fresh Laban 2 L: a clear week, and twice as much in Ramadan
const WAREHOUSE = Number(process.env.SHOT_WAREHOUSE ?? 1)
const viewer = await asRole('viewer')
const item = (await viewer.get(`/api/items?q=${encodeURIComponent(SKU)}`)).items.find((i) => i.sku === SKU)
if (!item) throw new Error(`The API knows no item ${SKU}.`)
await mkdir(FOLDER, { recursive: true })
const browser = await launch()

async function person(role, { phone = false, dark = false, prefix = '' } = {}) {
  const context = await browser.createBrowserContext()
  const page = await tab(context)
  await page.setViewport(
    phone
      ? { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }
      : { width: 1440, height: 900, deviceScaleFactor: 1 },
  )
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }])
  await page.evaluateOnNewDocument(
    (mode) => localStorage.setItem('mode-watcher-mode', mode),
    dark ? 'dark' : 'light',
  )
  await signIn(page, role, { prefix, then: phone ? 'h1' : '[data-kpis]' })
  return { context, page }
}

/** Waits until the page is quiet and every animation has ended. */
async function still(page) {
  await settle(page)
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  await sleep(900)
}

/** Saves the page in view as docs/screenshots/<name>.png; a phone screen is only kept for the composed picture. */
async function shoot(page, name, { save = true } = {}) {
  await still(page)
  const png = await page.screenshot()
  if (!save) return png
  const info = await sharp(png).png({ compressionLevel: 9 }).toFile(`${FOLDER}/${name}.png`)
  console.log(`${name}.png: ${info.width} x ${info.height}, ${Math.round(info.size / 1000)} kB`)
  return png
}

try {
  // --- Desktop, light ---------------------------------------------------------------------------------------------
  const desk = await person('manager')
  let page = desk.page
  await page.waitForFunction(() => document.querySelectorAll('[data-kpis] > *').length >= 4, {
    timeout: 30_000,
  })
  await shoot(page, 'dashboard')

  await page.setViewport({ width: 1440, height: 1180, deviceScaleFactor: 1 })
  await open(page, `/items/${item.id}`)
  await page.waitForSelector('[data-forecast-chart]', { timeout: 30_000 })
  await shoot(page, 'item-forecast')
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })

  await open(page, `/map?warehouse=${WAREHOUSE}`)
  await page.waitForSelector('[data-bin-map] [data-bin]')
  await shoot(page, 'bin-map')

  await open(page, '/replenishment')
  await page.waitForSelector('[data-repl-groups], [data-drafted]', { timeout: 30_000 })
  await shoot(page, 'replenishment')

  await open(page, '/reports/abc-xyz')
  await page.waitForSelector('[data-abc-matrix]', { timeout: 30_000 })
  await shoot(page, 'report-abc-xyz')

  await open(page, '/ar')
  await page.waitForFunction(() => document.querySelectorAll('[data-kpis] > *').length >= 4, {
    timeout: 30_000,
  })
  await shoot(page, 'arabic-dashboard')
  await desk.context.close()

  // --- Desktop, dark ----------------------------------------------------------------------------------------------
  const night = await person('manager', { dark: true })
  page = night.page
  await page.waitForFunction(() => document.querySelectorAll('[data-kpis] > *').length >= 4, {
    timeout: 30_000,
  })
  await shoot(page, 'dashboard-dark')
  await night.context.close()

  // --- Phone ------------------------------------------------------------------------------------------------------
  const phone = await person('staff', { phone: true })
  page = phone.page
  await open(page, '/m')
  await page.waitForSelector('[data-phone-warehouse]')
  await page.select('[data-phone-warehouse]', String(WAREHOUSE))
  const screens = [await shoot(page, 'phone-home', { save: false })]
  await open(page, '/m/pick')
  await page.waitForSelector('[data-pick-task], [data-pick-count]', { timeout: 20_000 })
  screens.push(await shoot(page, 'phone-pick', { save: false }))
  const [count] = await viewer.get('/api/counts?status=open&limit=1')
  await open(page, count ? `/m/count?id=${count.id}` : '/m/count')
  await page.waitForSelector(count ? '[data-phone-count-lines]' : 'h1', { timeout: 15_000 })
  screens.push(await shoot(page, 'phone-count', { save: false }))
  await phone.context.close()

  // Three phones side by side on a 1440 px canvas in the sand of the light theme.
  const width = 1440
  const top = 72
  const height = 844 + top * 2
  const gap = Math.round((width - 3 * 390) / 4)
  const mask = Buffer.from(
    '<svg width="390" height="844"><rect width="390" height="844" rx="34" ry="34"/></svg>',
  )
  const bezel = Buffer.from(
    '<svg width="406" height="860"><rect width="406" height="860" rx="42" ry="42" fill="#1d2b26"/></svg>',
  )
  const layers = []
  for (const [i, png] of screens.entries()) {
    const rounded = await sharp(png)
      .composite([{ input: mask, blend: 'dest-in' }])
      .png()
      .toBuffer()
    const left = gap + i * (390 + gap)
    layers.push({ input: bezel, left: left - 8, top: top - 8 }, { input: rounded, left, top })
  }
  const info = await sharp({ create: { width, height, channels: 4, background: '#efe7d8' } })
    .composite(layers)
    .png({ compressionLevel: 9 })
    .toFile(`${FOLDER}/phone.png`)
  console.log(`phone.png: ${info.width} x ${info.height}, ${Math.round(info.size / 1000)} kB`)
} finally {
  await browser.close().catch(() => {})
}
