// Shared by the browser checks and screenshots.mjs: finds Chrome, opens pages, signs in.
import { existsSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

export const WEB = (process.env.WEB_URL ?? 'http://localhost:3015').replace(/\/$/, '')
export const API = (process.env.API_URL ?? 'http://localhost:4015').replace(/\/$/, '')

const places = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
]

export function launch() {
  const executablePath = places.find((path) => path && existsSync(path))
  if (!executablePath) throw new Error('Chrome was not found. Set CHROME_PATH.')
  return puppeteer.launch({
    executablePath,
    args: ['--ignore-gpu-blocklist', '--hide-scrollbars', '--lang=en-US'],
  })
}

export const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

/** Counts the requests of a page. The browser's own count keeps the live streams of the pages that were left. */
function countRequests() {
  const send = window.fetch
  let open = 0
  let last = Date.now()
  window.fetch = async (...request) => {
    open++
    try {
      return await send(...request)
    } finally {
      open--
      last = Date.now()
    }
  }
  window.quietSince = (from) => open === 0 && Date.now() - Math.max(last, from) > 400
}

/** A new tab that `settle` can wait for. */
export async function tab(context) {
  const page = await context.newPage()
  await page.evaluateOnNewDocument(countRequests)
  return page
}

/** Waits until nothing was asked for and nothing is on its way for a moment. */
export const settle = (page) =>
  page.waitForFunction((from) => window.quietSince(from), { timeout: 20_000 }, Date.now()).catch(() => {})

export async function open(page, path) {
  await page.goto(WEB + path, { waitUntil: 'networkidle2', timeout: 60_000 })
}

export async function click(page, selector, at = 0) {
  await page.waitForSelector(selector, { timeout: 20_000 })
  const found = (await page.$$(selector)).at(at)
  if (!found) throw new Error(`Nothing at ${at} for ${selector}`)
  await found.evaluate((element) => {
    element.scrollIntoView({ block: 'center' })
    element.click()
  })
}

/** Signs in with the one-click demo button of a role and waits for the dashboard (or `then`). */
export async function signIn(page, role, { prefix = '', then = '[data-kpis]' } = {}) {
  await open(page, `${prefix}/sign-in`)
  await click(page, `[data-role=${role}]`)
  await page.waitForFunction(() => !location.pathname.endsWith('/sign-in'), { timeout: 60_000 })
  if (then) await page.waitForSelector(then, { timeout: 60_000 })
}

/** Talks to the API straight, as a demo role, to set up what a test needs. */
export async function asRole(role) {
  const response = await fetch(`${API}/api/auth/demo`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ role }),
  })
  if (!response.ok) throw new Error(`demo sign-in as ${role}: ${response.status}`)
  const { accessToken } = await response.json()
  const call = async (method, path, body) => {
    const r = await fetch(API + path, {
      method,
      headers: {
        authorization: `Bearer ${accessToken}`,
        'content-type': 'application/json',
        ...(method === 'GET' ? {} : { 'idempotency-key': crypto.randomUUID() }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await r.text()
    if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${text.slice(0, 300)}`)
    return text ? JSON.parse(text) : null
  }
  return { get: (path) => call('GET', path), post: (path, body) => call('POST', path, body) }
}
