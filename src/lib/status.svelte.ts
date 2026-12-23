/**
 * App-wide conditions that the shell shows: the API setting up the demo company on its first start, and the
 * browser being offline.
 */
export const status = $state({
  /** Seconds until the next try while the API answers 503 warming_up; 0 when it is ready. */
  warming: 0,
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
})

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => (status.online = true))
  window.addEventListener('offline', () => (status.online = false))
}
