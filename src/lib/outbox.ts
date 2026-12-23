/**
 * The phone's outbox. Every change from the floor (a receipt, a pick, a count) is written to IndexedDB first,
 * with the Idempotency-Key it will carry, and only then sent. Lost connection: it stays and goes later, with the
 * same key, so the API books it once however many times it arrives. Refused (a 4xx the person has to look at):
 * it is kept as failed, with the API's explanation, until they retry or discard it.
 */
import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { backoff } from './backoff'

export interface OutboxEntry {
  /** The Idempotency-Key; also the record's key. */
  key: string
  method: 'POST' | 'PUT'
  path: string
  body: unknown
  /** What the person did, in their words, for the sync list. */
  label: string
  /** Which screen it belongs to, such as "count:12", so the screen can show what is still waiting. */
  scope?: string
  /** What it decides, such as "pick:7". A new entry for the same slot takes the place of a refused one. */
  slot?: string
  /** Who made it. A phone goes from hand to hand; nobody sends the changes of somebody else. */
  userId?: number
  createdAt: number
  attempts: number
  nextAt: number
  state: 'pending' | 'failed'
  error?: string
  code?: string
}

export type NewEntry = Pick<
  OutboxEntry,
  'key' | 'method' | 'path' | 'body' | 'label' | 'scope' | 'slot' | 'userId'
>

export type SendResult = { ok: true } | { ok: false; retry: boolean; error: string; code?: string }

export interface FlushResult {
  sent: number
  failed: number
  waiting: number
}

interface Schema extends DBSchema {
  entries: { key: string; value: OutboxEntry; indexes: { byCreated: number } }
}

export class Outbox {
  #db: Promise<IDBPDatabase<Schema>> | null = null

  constructor(
    private readonly name = 'makhzan-outbox',
    private readonly now: () => number = Date.now,
    private readonly delay: (attempt: number) => number = (attempt) => backoff(attempt),
  ) {}

  #open(): Promise<IDBPDatabase<Schema>> {
    this.#db ??= openDB<Schema>(this.name, 1, {
      upgrade(db) {
        const store = db.createObjectStore('entries', { keyPath: 'key' })
        store.createIndex('byCreated', 'createdAt')
      },
    })
    // A browser that refused once (private mode, storage full) is asked again next time.
    this.#db.catch(() => (this.#db = null))
    return this.#db
  }

  async add(entry: NewEntry): Promise<OutboxEntry> {
    const db = await this.#open()
    const tx = db.transaction('entries', 'readwrite')
    // Two changes in one millisecond, or a clock set back, must not swap places.
    const newest = await tx.store.index('byCreated').openCursor(null, 'prev')
    const createdAt = Math.max(this.now(), (newest?.value.createdAt ?? 0) + 1)
    if (entry.slot) {
      for (const old of await tx.store.getAll()) {
        if (old.slot === entry.slot && old.state === 'failed' && old.userId === entry.userId)
          await tx.store.delete(old.key)
      }
    }
    const full: OutboxEntry = { ...entry, createdAt, attempts: 0, nextAt: 0, state: 'pending' }
    // put, not add: the same key twice is the same change.
    await tx.store.put(full)
    await tx.done
    return full
  }

  /** Oldest first: changes go out in the order they were made. */
  async all(): Promise<OutboxEntry[]> {
    const db = await this.#open()
    return db.getAllFromIndex('entries', 'byCreated')
  }

  async remove(key: string): Promise<void> {
    const db = await this.#open()
    await db.delete('entries', key)
  }

  /** Changes an entry that is still there; one that was discarded meanwhile stays gone. */
  async #update(key: string, change: Partial<OutboxEntry>): Promise<void> {
    const db = await this.#open()
    const tx = db.transaction('entries', 'readwrite')
    const entry = await tx.store.get(key)
    if (entry) await tx.store.put({ ...entry, ...change })
    await tx.done
  }

  /** Sends a failed or waiting entry again at the next flush. */
  retry(key: string): Promise<void> {
    return this.#update(key, { state: 'pending', nextAt: 0, error: undefined, code: undefined })
  }

  /** The network is back: everything waiting is due now instead of after its backoff. */
  async wake(): Promise<void> {
    for (const entry of await this.all()) {
      if (entry.state === 'pending' && entry.nextAt > 0) await this.#update(entry.key, { nextAt: 0 })
    }
  }

  /**
   * Sends what is due, oldest first, until nothing is left, so a change made during the round goes with it. A
   * network or server problem ends the round (the next entries would meet the same trouble) and backs the entry
   * off; a refusal marks only that entry and the round goes on. `mine` leaves out the changes of other people.
   */
  async flush(
    send: (entry: OutboxEntry) => Promise<SendResult>,
    mine: (entry: OutboxEntry) => boolean = () => true,
  ): Promise<FlushResult> {
    const result: FlushResult = { sent: 0, failed: 0, waiting: 0 }
    for (;;) {
      const waiting = (await this.all()).filter((entry) => entry.state === 'pending' && mine(entry))
      result.waiting = waiting.length
      const entry = waiting[0]
      // An entry still backing off holds back the ones behind it, so changes never overtake each other.
      if (!entry || entry.nextAt > this.now()) return result
      const outcome = await send(entry)
      if (outcome.ok) {
        await this.remove(entry.key)
        result.sent++
      } else if (outcome.retry) {
        const attempts = entry.attempts + 1
        await this.#update(entry.key, {
          attempts,
          nextAt: this.now() + this.delay(attempts - 1),
          error: outcome.error,
          code: outcome.code,
        })
        return result
      } else {
        await this.#update(entry.key, { state: 'failed', error: outcome.error, code: outcome.code })
        result.failed++
      }
    }
  }

  async close(): Promise<void> {
    if (this.#db) (await this.#db).close()
    this.#db = null
  }
}
