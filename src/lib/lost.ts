/**
 * Remembers the Idempotency-Key of changes whose answer never came. Nobody knows whether the API booked them, so
 * when the person does the same thing again it goes out with the same key, and the API gives the first result
 * instead of booking it twice. The phone screens do not need this: their outbox keeps the key with the change.
 */
export class LostAnswers {
  readonly #keys = new Map<string, { key: string; until: number }>()

  constructor(
    private readonly now: () => number = Date.now,
    private readonly keep = 30 * 60_000,
  ) {}

  /** The key to send: that of the lost change when there is one, the fresh one otherwise. */
  keyFor(change: string, fresh: string): string {
    const found = this.#keys.get(change)
    return found && found.until > this.now() ? found.key : fresh
  }

  /** The request went out and nothing came back. */
  lost(change: string, key: string): void {
    this.#keys.set(change, { key, until: this.now() + this.keep })
  }

  /** The API said yes or no: the same thing again is a new change. */
  answered(change: string): void {
    this.#keys.delete(change)
  }
}
