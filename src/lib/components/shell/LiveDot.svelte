<script lang="ts">
  import { live } from '$lib/live.svelte'
  import { href } from '$lib/i18n'
  import { m } from '$lib/paraglide/messages'
  import { cn } from '$lib/utils'

  const label = $derived(
    live.status === 'live'
      ? m.live_on()
      : live.status === 'retrying'
        ? m.live_retrying()
        : m.live_connecting(),
  )
</script>

<a
  href={href('/live')}
  data-live={live.status}
  class="inline-flex h-10 items-center justify-center gap-2 max-md:h-11 max-md:min-w-11 rounded-full border bg-card px-3 text-[13px] font-medium text-foreground/80 hover:bg-muted"
  title={label}
  aria-label={label}
>
  <span class="relative flex size-2.5">
    {#if live.status === 'live'}
      <span
        class="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-50 motion-reduce:hidden"
      ></span>
    {/if}
    <span
      class={cn(
        'relative inline-flex size-2.5 rounded-full',
        live.status === 'live'
          ? 'bg-success'
          : live.status === 'retrying'
            ? 'bg-warning'
            : 'bg-muted-foreground',
      )}
    ></span>
  </span>
  <span class="hidden lg:inline">{m.live_short()}</span>
</a>
