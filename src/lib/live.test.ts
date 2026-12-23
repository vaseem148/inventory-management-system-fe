import { beforeEach, describe, expect, it, vi } from 'vitest'

const tickets: ((ticket: { ticket: string; path: string }) => void)[] = []
const open: string[] = []

vi.mock('$app/navigation', () => ({ invalidate: vi.fn() }))
vi.mock('$env/dynamic/public', () => ({ env: { PUBLIC_API_URL: 'http://api.test/' } }))
vi.mock('$lib/api/client', () => ({
  api: { POST: vi.fn() },
  data: () => new Promise((answer) => tickets.push(answer)),
}))
vi.stubGlobal(
  'EventSource',
  class {
    constructor(readonly url: string) {
      open.push(url)
    }
    addEventListener() {}
    close() {
      open.splice(open.indexOf(this.url), 1)
    }
  },
)

const { live } = await import('./live.svelte')

/** The API answers the oldest request for a ticket. */
async function answer(ticket: string) {
  tickets.shift()?.({ ticket, path: '/api/live' })
  await new Promise((done) => setTimeout(done))
}

describe('the live stream', () => {
  beforeEach(() => {
    live.stop()
    tickets.length = 0
  })

  it('goes straight to the API, with its ticket', async () => {
    live.start()
    await answer('one')
    expect(open).toEqual(['http://api.test/api/live?ticket=one'])
  })

  it('is not opened by a ticket that arrives after signing out', async () => {
    live.start()
    live.stop()
    await answer('late')
    expect(open).toEqual([])
  })

  it('is one stream, also when the next person signs in before the first ticket is there', async () => {
    live.start()
    live.stop()
    live.start()
    await answer('first')
    await answer('second')
    expect(open).toEqual(['http://api.test/api/live?ticket=second'])
    live.stop()
    expect(open).toEqual([])
  })
})
