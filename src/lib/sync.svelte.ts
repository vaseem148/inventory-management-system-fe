/**
 * The outbox at work in the page: what is waiting, sending when the network is back, every 15 seconds while
 * something waits, and right after each change. The screens show `sync.summary`; the list lets a person retry
 * or discard what the API refused. Only the changes of the person signed in are shown and sent.
 */
import { invalidate } from '$app/navigation'
import { authedFetch } from '$lib/api/client'
import { Outbox, type NewEntry, type OutboxEntry, type SendResult } from '$lib/outbox'
import { isRetryable, problemFrom } from '$lib/problem'
import { session } from '$lib/session.svelte'

const outbox = new Outbox()

const state = $state({
  entries: [] as OutboxEntry[],
  /** What left the outbox because the API has it, and when; see `unsettled`. */
  sent: [] as { entry: OutboxEntry; at: number }[],
  syncing: false,
})

let flushing: Promise<void> | null = null
let started = false
// Keys the person threw away: they left the outbox without reaching the API.
// eslint-disable-next-line svelte/prefer-svelte-reactivity
const discarded = new Set<string>()
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('makhzan-outbox')

const mine = (entry: OutboxEntry) => session.user !== null && entry.userId === session.user.id

async function reload() {
  let entries: OutboxEntry[]
  try {
    entries = await outbox.all()
  } catch {
    // IndexedDB is not available (private mode on some browsers): nothing is kept, see `queue`.
    return
  }
  const left = new Set(entries.map((e) => e.key))
  const gone = state.entries.filter((e) => e.state === 'pending' && !left.has(e.key) && !discarded.has(e.key))
  if (gone.length) settle(gone)
  state.entries = entries
}

function settle(entries: OutboxEntry[]) {
  const at = Date.now()
  state.sent = [...state.sent, ...entries.map((entry) => ({ entry, at }))].slice(-200)
}

async function send(entry: Pick<OutboxEntry, 'key' | 'method' | 'path' | 'body'>): Promise<SendResult> {
  let response: Response
  try {
    response = await authedFetch(
      new Request(entry.path, {
        method: entry.method,
        headers: { 'content-type': 'application/json', 'idempotency-key': entry.key },
        body: JSON.stringify(entry.body),
      }),
      { wait: false },
    )
  } catch {
    return { ok: false, retry: true, error: 'offline' }
  }
  if (response.ok) {
    await response.body?.cancel().catch(() => {})
    return { ok: true }
  }
  const problem = await problemFrom(response)
  return {
    ok: false,
    // Signed out or the API in trouble: keep it, it will go when that is fixed.
    retry: response.status === 401 || isRetryable(response.status),
    error: problem.detail ?? problem.title ?? `HTTP ${response.status}`,
    code: problem.code,
  }
}

/** One tab sends at a time, so two open tabs cannot send the same person's changes out of order. */
const alone = (run: () => Promise<void>): Promise<void> =>
  navigator.locks ? navigator.locks.request('makhzan-outbox', run) : run()

function flush(): Promise<void> {
  if (!session.user) return Promise.resolve()
  flushing ??= (async () => {
    state.syncing = true
    let sent = 0
    try {
      await alone(async () => {
        const result = await outbox.flush(async (entry) => {
          // The person may have signed out, or handed the phone on, in the middle of a round.
          if (!mine(entry)) return { ok: false, retry: true, error: 'offline' }
          return send(entry)
        }, mine)
        sent = result.sent
      })
    } catch {
      // IndexedDB unavailable: nothing to send.
    } finally {
      await reload()
      state.syncing = false
      flushing = null
      if (sent > 0) {
        channel?.postMessage('sent')
        void invalidate('app:data')
      }
    }
  })()
  return flushing
}

export const sync = {
  /** The changes of the person signed in. */
  get entries() {
    return state.entries.filter(mine)
  },
  /** How many changes of other people wait on this device until they sign in again. */
  get others() {
    return session.user ? state.entries.filter((e) => !mine(e)).length : 0
  },
  get syncing() {
    return state.syncing
  },
  get pending() {
    return this.entries.filter((e) => e.state === 'pending').length
  },
  get failed() {
    return this.entries.filter((e) => e.state === 'failed').length
  },
  /** What the phone screens show: everything saved, something waiting, sending, or something refused. */
  get summary(): 'saved' | 'waiting' | 'syncing' | 'failed' {
    if (this.failed > 0) return 'failed'
    if (state.syncing && this.pending > 0) return 'syncing'
    return this.pending > 0 ? 'waiting' : 'saved'
  },
  /** Entries of one screen that still wait to be sent, such as "count:12". */
  waiting(scope: string) {
    return this.entries.filter((e) => e.scope === scope && e.state === 'pending')
  },
  /** The change that the API refused for one task or line, until someone makes it again or drops it. */
  refused(scope: string, slot: string) {
    return this.entries.find((e) => e.scope === scope && e.slot === slot && e.state === 'failed')
  },
  /**
   * Changes of one screen that the data on it cannot contain yet: still waiting, or sent after that data was
   * asked for at `asked`. A screen adds these to what the API said; a refused change is not among them, so it
   * undoes itself.
   */
  unsettled(scope: string, asked: number) {
    return [
      ...state.sent.filter((s) => s.at >= asked && mine(s.entry)).map((s) => s.entry),
      ...this.waiting(scope),
    ].filter((e) => e.scope === scope)
  },
  /**
   * Saves the change on this device, then tries to send it at once. False when it could neither be saved nor
   * sent, so the screen keeps what was typed.
   */
  async queue(change: Omit<NewEntry, 'key' | 'userId'>): Promise<boolean> {
    if (!session.user) return false
    const entry = { ...change, key: crypto.randomUUID(), userId: session.user.id }
    try {
      const saved = await outbox.add(entry)
      // Into the list at once: a running round may send it before the next look at the database.
      if (!state.entries.some((e) => e.key === saved.key)) state.entries = [...state.entries, saved]
    } catch {
      // No storage on this browser: send it right away or say that it did not work.
      const result = await send(entry)
      if (!result.ok) return false
      settle([{ ...entry, createdAt: Date.now(), attempts: 1, nextAt: 0, state: 'pending' }])
      void invalidate('app:data')
      return true
    }
    await reload()
    // A round that is just ending may have looked before this entry was there.
    void (flushing ?? Promise.resolve()).then(flush)
    return true
  },
  /** Everything waiting is tried now, whatever its backoff says: the person asked for it. */
  async now() {
    await outbox.wake().catch(() => {})
    await flush()
  },
  async retry(key: string) {
    await outbox.retry(key)
    await reload()
    void flush()
  },
  async discard(key: string) {
    discarded.add(key)
    await outbox.remove(key)
    await reload()
  },
  start() {
    // Another person may have signed in since; what they left waiting goes now.
    if (started) return void reload().then(flush)
    if (typeof window === 'undefined') return
    started = true
    void reload().then(flush)
    window.addEventListener('online', () => void this.now())
    if (channel) channel.onmessage = () => void reload()
    setInterval(() => {
      if (this.pending > 0) void flush()
    }, 15_000)
  },
}
