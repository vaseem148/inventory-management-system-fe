<script lang="ts">
  import { onMount } from 'svelte'
  import { toast } from 'svelte-sonner'
  import { live, refetchSoon, type Change } from '$lib/live.svelte'
  import { locale } from '$lib/i18n'
  import { actionLabel, summaryText } from '$lib/labels'
  import { session } from '$lib/session.svelte'
  import { sync } from '$lib/sync.svelte'

  /** What is worth a toast when someone else does it; everything else only refreshes the page quietly. */
  const loud = new Set([
    'po.received',
    'order.shipped',
    'transfer.shipped',
    'transfer.received',
    'count.submitted',
    'lot.quarantine',
    'lot.blocked',
    'alert.expiry',
    'location.blocked',
  ])

  function heard(change: Change) {
    refetchSoon()
    if (change.user && change.user === session.user?.name) return
    if (!loud.has(change.action)) return
    const title = actionLabel(change.action)
    toast(locale() === 'ar' ? title : summaryText(change.summary), {
      description: locale() === 'ar' ? undefined : change.user ? `${title} · ${change.user}` : title,
    })
  }

  onMount(() => {
    live.start()
    sync.start()
    return live.on(heard)
  })
</script>
