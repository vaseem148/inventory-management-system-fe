/**
 * Runs a change from a desktop screen: sends it once with a fresh Idempotency-Key, refreshes the page's data,
 * and tells the person how it went in a toast. Returns the API's answer, or null when it was refused.
 */
import { invalidate } from '$app/navigation'
import { toast } from 'svelte-sonner'
import { locale } from '$lib/i18n'
import { refusal } from '$lib/labels'
import { m } from '$lib/paraglide/messages'
import { ApiError } from '$lib/problem'

export async function act<T>(
  run: (key: string) => Promise<T>,
  { success, refresh = true }: { success?: string | ((value: T) => string); refresh?: boolean } = {},
): Promise<T | null> {
  try {
    const value = await run(crypto.randomUUID())
    if (success) toast.success(typeof success === 'function' ? success(value) : success)
    if (refresh) await invalidate('app:data')
    return value
  } catch (error) {
    if (error instanceof ApiError) {
      const text = refusal(error, locale())
      toast.error(text.title, { description: text.detail })
    } else {
      toast.error(m.err_offline())
    }
    return null
  }
}
