<script lang="ts">
  import OctagonX from '@lucide/svelte/icons/octagon-x'
  import { locale } from '$lib/i18n'
  import { problemText } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'
  import { sync } from '$lib/sync.svelte'

  /** Why the API refused the last try for a task or a line; nothing when it did not. */
  let { scope, slot }: { scope: string; slot: string } = $props()
  const entry = $derived(sync.refused(scope, slot))
</script>

{#if entry}
  <p
    class="mt-3 flex gap-2 rounded-lg bg-danger-soft px-3 py-2 text-start text-sm text-danger"
    data-refused={slot}
  >
    <OctagonX class="mt-0.5 size-4 shrink-0" />
    <span>{m.m_refused({ reason: problemText(entry.code, entry.error ?? '', locale()).title })}</span>
  </p>
{/if}
