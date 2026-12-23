import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { Outbox, type OutboxEntry, type SendResult } from './outbox'

let n = 0
function fresh(now: { t: number }) {
  return new Outbox(
    `test-outbox-${++n}`,
    () => now.t,
    (attempt) => 1000 * 2 ** attempt,
  )
}
const entry = (key: string, path = '/api/counts/1/entries') => ({
  key,
  method: 'POST' as const,
  path,
  body: { lineId: 1, countedQty: 5 },
  label: `count ${key}`,
  scope: 'count:1',
})

describe('outbox', () => {
  it('keeps entries in the order they were made, and the same key only once', async () => {
    const now = { t: 1 }
    const box = fresh(now)
    await box.add(entry('a'))
    now.t = 2
    await box.add(entry('b'))
    now.t = 3
    await box.add(entry('a'))
    expect((await box.all()).map((e) => e.key)).toEqual(['b', 'a'])
  })

  it('sends with the stored key and forgets what went through', async () => {
    const now = { t: 1 }
    const box = fresh(now)
    await box.add(entry('k1'))
    await box.add(entry('k2'))
    const seen: string[] = []
    const result = await box.flush(async (e) => {
      seen.push(e.key)
      return { ok: true }
    })
    expect(seen).toEqual(['k1', 'k2'])
    expect(result).toEqual({ sent: 2, failed: 0, waiting: 0 })
    expect(await box.all()).toEqual([])
  })

  it('stops at the first network failure and backs off, keeping the order', async () => {
    const now = { t: 1000 }
    const box = fresh(now)
    await box.add(entry('k1'))
    await box.add(entry('k2'))
    let calls = 0
    const offline = async (): Promise<SendResult> => {
      calls++
      return { ok: false, retry: true, error: 'offline' }
    }
    expect(await box.flush(offline)).toEqual({ sent: 0, failed: 0, waiting: 2 })
    expect(calls).toBe(1)
    const [first] = await box.all()
    expect(first).toMatchObject({ key: 'k1', attempts: 1, nextAt: 2000, state: 'pending', error: 'offline' })

    // Not due yet: nothing is sent.
    now.t = 1500
    expect(await box.flush(offline)).toEqual({ sent: 0, failed: 0, waiting: 2 })
    expect(calls).toBe(1)

    // Back online once it is due: both go, oldest first.
    now.t = 2000
    const order: string[] = []
    expect(
      await box.flush(async (e) => {
        order.push(e.key)
        return { ok: true }
      }),
    ).toEqual({ sent: 2, failed: 0, waiting: 0 })
    expect(order).toEqual(['k1', 'k2'])
  })

  it('backs off further on every failure', async () => {
    const now = { t: 0 }
    const box = fresh(now)
    await box.add(entry('k1'))
    const offline = async (): Promise<SendResult> => ({ ok: false, retry: true, error: 'offline' })
    const waits: number[] = []
    for (let i = 0; i < 3; i++) {
      await box.flush(offline)
      const [e] = await box.all()
      waits.push(e!.nextAt - now.t)
      now.t = e!.nextAt
    }
    expect(waits).toEqual([1000, 2000, 4000])
  })

  it('keeps a refusal as failed with the reason, and carries on with the rest', async () => {
    const now = { t: 1 }
    const box = fresh(now)
    await box.add(entry('bad'))
    await box.add(entry('good'))
    const result = await box.flush(async (e) =>
      e.key === 'bad'
        ? { ok: false, retry: false, error: 'This bin is blocked', code: 'location_blocked' }
        : { ok: true },
    )
    expect(result).toEqual({ sent: 1, failed: 1, waiting: 0 })
    const [kept] = await box.all()
    expect(kept).toMatchObject({
      key: 'bad',
      state: 'failed',
      error: 'This bin is blocked',
      code: 'location_blocked',
    })

    // Failed entries are not sent again on their own.
    let calls = 0
    await box.flush(async () => {
      calls++
      return { ok: true }
    })
    expect(calls).toBe(0)

    // Retry puts it back in line; discard removes it.
    await box.retry('bad')
    expect((await box.all())[0]).toMatchObject({ state: 'pending', nextAt: 0, error: undefined })
    await box.remove('bad')
    expect(await box.all()).toEqual([])
  })

  it('survives a reload: a new outbox on the same database sees what was waiting', async () => {
    const now = { t: 1 }
    const name = `test-outbox-reload-${++n}`
    const first = new Outbox(name, () => now.t)
    await first.add(entry('k1'))
    await first.close()
    const second = new Outbox(name, () => now.t)
    const kept: OutboxEntry[] = await second.all()
    expect(kept.map((e) => e.key)).toEqual(['k1'])
    expect(kept[0]!.body).toEqual({ lineId: 1, countedQty: 5 })
  })

  it('sends what was added while the round was running', async () => {
    const box = fresh({ t: 1 })
    await box.add(entry('first'))
    const seen: string[] = []
    const result = await box.flush(async (e) => {
      seen.push(e.key)
      if (e.key === 'first') await box.add(entry('second'))
      return { ok: true }
    })
    expect(seen).toEqual(['first', 'second'])
    expect(result).toEqual({ sent: 2, failed: 0, waiting: 0 })
  })

  it('keeps the order of changes made in the same millisecond', async () => {
    const box = fresh({ t: 5 })
    for (const key of ['z', 'm', 'a']) await box.add(entry(key))
    expect((await box.all()).map((e) => e.key)).toEqual(['z', 'm', 'a'])
  })

  it('leaves the changes of another person on the phone alone', async () => {
    const box = fresh({ t: 1 })
    await box.add({ ...entry('ravi'), userId: 3 })
    await box.add({ ...entry('omar'), userId: 2 })
    const seen: string[] = []
    const result = await box.flush(
      async (e) => {
        seen.push(e.key)
        return { ok: true }
      },
      (e) => e.userId === 2,
    )
    expect(seen).toEqual(['omar'])
    expect(result).toEqual({ sent: 1, failed: 0, waiting: 0 })
    expect((await box.all()).map((e) => e.key)).toEqual(['ravi'])
  })

  it('does not bring back an entry that was discarded while it was being sent', async () => {
    const box = fresh({ t: 1 })
    await box.add(entry('gone'))
    await box.flush(async (e) => {
      await box.remove(e.key)
      return { ok: false, retry: true, error: 'offline' }
    })
    expect(await box.all()).toEqual([])
  })

  it('replaces a refused change when the person does the same thing again', async () => {
    const box = fresh({ t: 1 })
    await box.add({ ...entry('wrong'), slot: 'pick:7' })
    await box.add({ ...entry('other'), slot: 'pick:8' })
    await box.flush(async () => ({ ok: false, retry: false, error: 'No' }))
    await box.add({ ...entry('right'), slot: 'pick:7' })
    expect((await box.all()).map((e) => [e.key, e.state])).toEqual([
      ['other', 'failed'],
      ['right', 'pending'],
    ])
  })

  it('sends at once when the network is back, without waiting out the backoff', async () => {
    const now = { t: 0 }
    const box = fresh(now)
    await box.add(entry('k1'))
    await box.flush(async () => ({ ok: false, retry: true, error: 'offline' }))
    let calls = 0
    const online = async (): Promise<SendResult> => {
      calls++
      return { ok: true }
    }
    // Still inside the backoff: nothing goes out.
    expect(await box.flush(online)).toEqual({ sent: 0, failed: 0, waiting: 1 })
    expect(calls).toBe(0)
    await box.wake()
    expect(await box.flush(online)).toEqual({ sent: 1, failed: 0, waiting: 0 })
    expect(await box.all()).toEqual([])
  })
})
