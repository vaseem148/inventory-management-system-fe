import { describe, expect, it } from 'vitest'
import { kept } from './kept'
import { ApiError } from './problem'

const answer =
  <T>(value: T) =>
  () =>
    Promise.resolve(value)
const silence = () => Promise.reject(new TypeError('Failed to fetch'))

describe('answers kept for a phone without a connection', () => {
  it('gives the last answer, and when it was asked for, when nobody answers', async () => {
    const before = Date.now()
    const first = await kept(1, 'picks', answer([7]))
    expect(first).toMatchObject({ value: [7], old: false })
    expect(first.asked).toBeGreaterThanOrEqual(before)
    expect(await kept(1, 'picks', silence)).toEqual({ value: [7], asked: first.asked, old: true })
    expect(await kept(1, 'picks', answer([8]))).toMatchObject({ value: [8], old: false })
  })

  it('does not wait for ever for an answer that may never come', async () => {
    await kept(1, 'orders', answer(['old']))
    const never = () => new Promise<string[]>(() => {})
    expect(await kept(1, 'orders', never, 5)).toMatchObject({ value: ['old'], old: true })
  })

  it('takes trouble on the way for silence, and a refusal for an answer', async () => {
    await kept(1, 'counts', answer('mine'))
    const problem = (status: number) => () => Promise.reject(new ApiError({ status }))
    expect(await kept(1, 'counts', problem(502))).toMatchObject({ value: 'mine', old: true })
    await expect(kept(1, 'counts', problem(403))).rejects.toMatchObject({ status: 403 })
  })

  it('has nothing for another question or another person', async () => {
    await kept(1, 'mine', answer('mine'))
    await expect(kept(1, 'yours', silence)).rejects.toThrow('Failed to fetch')
    await expect(kept(2, 'mine', silence)).rejects.toThrow('Failed to fetch')
  })
})
