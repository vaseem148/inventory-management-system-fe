/**
 * A keyboard-wedge scanner types the code faster than any person, then presses Enter. This tells the two apart:
 * characters that arrive less than `maxGap` ms apart, at least `minLength` of them, ended by Enter.
 */
export interface Wedge {
  /** Feed every key press. Returns true when this Enter finished a scan, so the caller can swallow it. */
  key(key: string, time: number): boolean
  reset(): void
}

export function createWedge(
  onScan: (code: string) => void,
  { maxGap = 45, minLength = 6 }: { maxGap?: number; minLength?: number } = {},
): Wedge {
  let buffer = ''
  let last = -Infinity
  return {
    key(key, time) {
      if (time - last > maxGap) buffer = ''
      last = time
      if (key === 'Enter') {
        const code = buffer
        buffer = ''
        if (code.length >= minLength) {
          onScan(code)
          return true
        }
        return false
      }
      if (key.length === 1) buffer += key
      return false
    },
    reset() {
      buffer = ''
      last = -Infinity
    },
  }
}
