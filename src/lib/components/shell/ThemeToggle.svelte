<script lang="ts">
  import Sun from '@lucide/svelte/icons/sun'
  import Moon from '@lucide/svelte/icons/moon'
  import { mode, setMode } from 'mode-watcher'
  import { m } from '$lib/paraglide/messages'

  const dark = $derived(mode.current === 'dark')
</script>

<button
  type="button"
  class="inline-flex size-10 items-center max-md:size-11 justify-center rounded-full border bg-card text-foreground/80 hover:bg-muted"
  onclick={() => setMode(dark ? 'light' : 'dark')}
  aria-label={dark ? m.theme_light() : m.theme_dark()}
  title={dark ? m.theme_light() : m.theme_dark()}
>
  {#if dark}<Sun class="size-[18px]" />{:else}<Moon class="size-[18px]" />{/if}
</button>
