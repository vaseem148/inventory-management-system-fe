import { describe, expect, it } from 'vitest'
import { backoff } from './backoff'

describe('backoff', () => {
  it('doubles from one second and stops at thirty', () => {
    const top = (attempt: number) => backoff(attempt, { random: () => 1 })
    expect([0, 1, 2, 3, 4, 5, 6, 12].map(top)).toEqual([1000, 2000, 4000, 8000, 16000, 30000, 30000, 30000])
  })

  it('waits at least half of the ceiling, so jitter never makes it hammer', () => {
    const low = (attempt: number) => backoff(attempt, { random: () => 0 })
    expect([0, 1, 5].map(low)).toEqual([500, 1000, 15000])
  })

  it('spreads phones out between the two', () => {
    const seen = new Set(Array.from({ length: 50 }, () => backoff(3)))
    expect(seen.size).toBeGreaterThan(10)
    for (const wait of seen) {
      expect(wait).toBeGreaterThanOrEqual(4000)
      expect(wait).toBeLessThanOrEqual(8000)
    }
  })

  it('treats nonsense attempts as the first', () => {
    expect(backoff(-3, { random: () => 1 })).toBe(1000)
  })
})
