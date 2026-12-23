/**
 * What the two browser checks share: steps with a name and a time, waiting, and the look at a page that every
 * visit ends with.
 */
import { readFileSync } from 'node:fs'
import { sleep, tab } from './browser.mjs'

export const en = JSON.parse(readFileSync(new URL('../messages/en.json', import.meta.url), 'utf8'))
export const SWITCH = 'العربية'
/** English sentences of the interface; one of them on an Arabic page means a string was not translated. */
const english = Object.entries(en)
  .filter(
    ([key, text]) =>
      key !== '$schema' &&
      typeof text === 'string' &&
      !text.includes('{') &&
      /[a-z]{3}/.test(text) &&
      text.length >= 4,
  )
  .map(([, text]) => text)

/**
 * ONLY=phone runs the steps with that word in their name; those of drive-trouble.mjs stand on their own. In drive.mjs
 * the desktop steps share one page, so name the sign-in too: ONLY='sign-in as,transfer'.
 */
const only = process.env.ONLY?.split(',')
let failures = 0
const passed = []
export async function step(name, run) {
  if (only && !only.some((word) => name.includes(word))) return
  const started = Date.now()
  try {
    const note = await run()
    passed.push(name)
    console.log(`ok   ${name}${note ? ` (${note})` : ''} ${Date.now() - started} ms`)
  } catch (error) {
    failures++
    console.log(`FAIL ${name}: ${String(error?.message ?? error).split('\n')[0]}`)
  }
}
export function must(condition, message) {
  if (!condition) throw new Error(message)
}
export async function until(what, check, timeout = 20_000) {
  const end = Date.now() + timeout
  for (;;) {
    const value = await check()
    if (value) return value
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`)
    await sleep(400)
  }
}

/**
 * What a person would trip over on the page in view: language and direction, one h1, no sideways scroll,
 * controls without a name and, on a phone, targets under 44 px or text under 13 px. On English pages no Arabic
 * but the switch; on Arabic pages no English sentence of the interface.
 */
export async function look(page, { lang = 'en', phone = false } = {}) {
  // A dialog that is just opening is smaller than it will be.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished.catch(() => {})),
    ),
  )
  const problems = await page.evaluate(
    ({ lang, phone, width, SWITCH, english }) => {
      const out = []
      const visible = (el) => {
        const box = el.getBoundingClientRect()
        const style = getComputedStyle(el)
        return box.width > 0 && box.height > 0 && style.visibility !== 'hidden' && style.display !== 'none'
      }
      const html = document.documentElement
      if (html.lang !== lang) out.push(`lang is ${html.lang}`)
      if (html.dir !== (lang === 'ar' ? 'rtl' : 'ltr')) out.push(`dir is ${html.dir}`)
      const h1 = [...document.querySelectorAll('h1')].filter(visible)
      if (h1.length !== 1) out.push(`${h1.length} h1`)
      if (html.scrollWidth > width + 1) out.push(`sideways scroll: ${html.scrollWidth} px in ${width}`)
      for (const el of document.querySelectorAll('input:not([type=hidden]), select, textarea')) {
        if (!visible(el)) continue
        if (!(el.labels?.length || el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')))
          out.push(`no label: ${el.outerHTML.slice(0, 90)}`)
      }
      for (const el of document.querySelectorAll('button, a[href], [role=button], [role=tab], summary')) {
        // The way past the menu is there for the keyboard only and shows when it has the focus.
        if (!visible(el) || el.matches('.sr-only:not(:focus)')) continue
        const name = (
          el.getAttribute('aria-label') ||
          el.textContent ||
          el.getAttribute('title') ||
          ''
        ).trim()
        if (!name) out.push(`no name: ${el.outerHTML.slice(0, 90)}`)
        if (phone && getComputedStyle(el).display !== 'inline') {
          const box = el.getBoundingClientRect()
          if (box.height < 44 - 0.5)
            out.push(`target ${Math.round(box.height)} px high: ${(name || el.tagName).slice(0, 40)}`)
        }
      }
      if (phone) {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const el = node.parentElement
          if (!node.textContent.trim() || !el || !visible(el) || el.closest('svg')) continue
          const size = parseFloat(getComputedStyle(el).fontSize)
          if (size < 13 - 0.01) out.push(`text ${size} px: ${node.textContent.trim().slice(0, 40)}`)
        }
      }
      const text = document.body.innerText
      if (lang === 'en' && /[\u0600-\u06FF]/.test(text.replaceAll(SWITCH, '')))
        out.push(
          `Arabic on an English page: ${text.match(/[\u0600-\u06FF][\u0600-\u06FF\s]*/)[0].slice(0, 40)}`,
        )
      if (lang === 'ar') {
        const strings = new Set()
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
        for (let node = walker.nextNode(); node; node = walker.nextNode())
          if (node.parentElement && visible(node.parentElement)) strings.add(node.textContent.trim())
        for (const el of document.querySelectorAll('[aria-label], [placeholder], [title]'))
          for (const name of ['aria-label', 'placeholder', 'title'])
            if (el.getAttribute(name)) strings.add(el.getAttribute(name).trim())
        const leaked = english.filter((sentence) => strings.has(sentence))
        if (leaked.length) out.push(`English on an Arabic page: ${leaked.slice(0, 5).join(' | ')}`)
      }
      return [...new Set(out)]
    },
    // The width that was asked for: a phone's innerWidth grows with a page that is too wide.
    { lang, phone, width: page.viewport().width, SWITCH, english },
  )
  if (problems.length) throw new Error(`${new URL(page.url()).pathname}: ${problems.slice(0, 8).join('; ')}`)
}

/** Console errors and failed requests, except the expected ones (no session yet, the offline part). */
export const noise = []
function watch(page, label) {
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    const text = message.text()
    if (/status of 401/.test(text) || /ERR_INTERNET_DISCONNECTED|Failed to fetch|NetworkError/.test(text))
      return
    noise.push(`${label}: ${text.slice(0, 160)}`)
  })
  page.on('pageerror', (error) => noise.push(`${label}: ${error.message.slice(0, 160)}`))
  page.on('dialog', (dialog) => dialog.accept())
  return page
}

export async function newPage(browser, label, { phone = false } = {}) {
  const context = await browser.createBrowserContext()
  const page = watch(await tab(context), label)
  await page.setViewport(
    phone ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: 1440, height: 900 },
  )
  return { context, page }
}

/** A page in a browser context of its own (its own cookies, so its own person), closed afterwards whatever happens. */
export async function using(browser, label, options, run) {
  const { context, page } = await newPage(browser, label, options)
  try {
    return await run(page)
  } finally {
    await context.close().catch(() => {})
  }
}

/** Prints the sum and ends the script: exit code 1 when a step failed. */
export function finish() {
  console.log(`\n${passed.length} passed, ${failures} failed`)
  process.exit(failures ? 1 : 0)
}
