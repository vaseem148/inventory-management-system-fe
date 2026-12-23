<script lang="ts">
  import CloudOff from '@lucide/svelte/icons/cloud-off'
  import { when } from '$lib/format'
  import { locale } from '$lib/i18n'
  import { refetchSoon } from '$lib/live.svelte'
  import { m } from '$lib/paraglide/messages'

  /** Says that what is on the screen is from an earlier time, and asks again while it is. Null: it is not. */
  let { at }: { at: number | null } = $props()

  $effect(() => {
    if (at === null) return
    const again = () => refetchSoon(0)
    const timer = setInterval(again, 15_000)
    window.addEventListener('online', again)
    return () => {
      clearInterval(timer)
      window.removeEventListener('online', again)
    }
  })
</script>

{#if at !== null}
  <p class="mb-4 flex gap-2 rounded-lg bg-warning-soft px-3 py-2 text-sm" role="status" data-old-list>
    <CloudOff class="mt-0.5 size-4 shrink-0 text-accent-foreground dark:text-warning" />
    <span>{m.m_old_list({ when: when(new Date(at).toISOString(), locale()) })}</span>
  </p>
{/if}
