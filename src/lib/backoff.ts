/**
 * How long to wait before the next try: doubling from `base` up to `max`, with "equal jitter" (somewhere between
 * half and all of that), so that many phones coming back online at once do not knock together.
 */
export function backoff(
  attempt: number,
  {
    base = 1000,
    max = 30_000,
    random = Math.random,
  }: { base?: number; max?: number; random?: () => number } = {},
): number {
  const ceiling = Math.min(max, base * 2 ** Math.max(0, Math.min(attempt, 30)))
  return Math.round(ceiling / 2 + (random() * ceiling) / 2)
}
