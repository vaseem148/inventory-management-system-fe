/**
 * The last answers behind the phone screens. What was opened once opens again without a connection: a picker walks
 * into the cold room and out again, and goes from one screen to the next while the Wi-Fi is gone. It lives as long
 * as the page does and only ever answers the person who asked.
 */
import { ApiError, isRetryable } from '$lib/problem'

export interface Kept<T> {
  value: T
  /** When this answer was asked for: what was done after that is not in it. */
  asked: number
  /** Nobody answers now, so this is the answer of an earlier time. */
  old: boolean
}

/** Bad Wi-Fi does not refuse, it says nothing. After this long the last answer is better than an empty screen. */
const PATIENCE = 4_000

const answers = new Map<string, { value: unknown; asked: number }>()

export async function kept<T>(
  person: number | undefined,
  question: string,
  ask: () => Promise<T>,
  patience = PATIENCE,
): Promise<Kept<T>> {
  const slot = `${person} ${question}`
  const asked = Date.now()
  const last = () => {
    const answer = answers.get(slot)
    return answer && { value: answer.value as T, asked: answer.asked, old: true }
  }
  const fresh = ask().then(
    (value) => {
      answers.set(slot, { value, asked })
      return { value, asked, old: false }
    },
    (error: unknown) => {
      // A refusal is an answer. Only silence is bridged.
      const answer = error instanceof ApiError && !isRetryable(error.status) ? undefined : last()
      if (answer) return answer
      throw error
    },
  )
  if (!last()) return fresh
  let timer: ReturnType<typeof setTimeout> | undefined
  const waited = new Promise<Kept<T>>((done) => {
    timer = setTimeout(() => done(last()!), patience)
  })
  return Promise.race([fresh, waited]).finally(() => clearTimeout(timer))
}
