import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

type Message = string | { match: Record<string, string> }[]

/** All texts of a message on one line: a plural has several, a plain one has one. */
const read = (locale: string): Record<string, string> => {
  const { $schema: _schema, ...messages } = JSON.parse(readFileSync(`messages/${locale}.json`, 'utf8'))
  return Object.fromEntries(
    Object.entries(messages as Record<string, Message>).map(([key, message]) => [
      key,
      typeof message === 'string' ? message : message.flatMap((v) => Object.values(v.match)).join('\n'),
    ]),
  )
}
const en = read('en')
const ar = read('ar')
const params = (text: string) =>
  [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]))].sort()
const arabic = /[\u0600-\u06FF]/

describe('messages', () => {
  it('has the same keys in English and Arabic', () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort())
  })

  it('uses the same placeholders in both languages', () => {
    const different = Object.keys(en).filter(
      (key) => params(en[key]!).join() !== params(ar[key] ?? '').join(),
    )
    expect(different).toEqual([])
  })

  it('has a text for every plural of the language', () => {
    // Paraglide shows the key of the message when a form is missing: "other" does not stand in for it.
    const forms = { en: ['one', 'other'], ar: ['zero', 'one', 'two', 'few', 'many', 'other'] }
    const missing = Object.entries(forms).flatMap(([locale, needed]) =>
      Object.entries(
        JSON.parse(readFileSync(`messages/${locale}.json`, 'utf8')) as Record<string, Message>,
      ).flatMap(([key, message]) =>
        typeof message === 'string'
          ? []
          : message.flatMap(({ match }) =>
              needed.filter((form) => !(`p=${form}` in match)).map((form) => `${locale} ${key} ${form}`),
            ),
      ),
    )
    expect(missing).toEqual([])
  })

  it('writes every Arabic message in Arabic', () => {
    // A message made only of placeholders and punctuation, like "{from}–{to}", has nothing to translate.
    const words = (text: string) => text.replace(/\{\w+\}/g, '').replace(/[\s\p{P}\p{S}\d]/gu, '')
    const untranslated = Object.keys(ar).filter((key) => words(ar[key]!) !== '' && !arabic.test(ar[key]!))
    expect(untranslated).toEqual([])
  })

  it('keeps Arabic out of the English messages', () => {
    expect(Object.keys(en).filter((key) => arabic.test(en[key]!))).toEqual([])
  })
})
