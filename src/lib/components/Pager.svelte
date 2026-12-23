<script lang="ts">
  import ChevronLeft from '@lucide/svelte/icons/chevron-left'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import Button from '$lib/components/ui/Button.svelte'
  import { number } from '$lib/format'
  import { locale } from '$lib/i18n'
  import { m } from '$lib/paraglide/messages'

  /** Previous and next pages of a list, as links, so the page is in the address and survives a reload. */
  let {
    offset,
    limit,
    count,
    total,
    to,
  }: {
    offset: number
    limit: number
    /** Rows on this page. */
    count: number
    /** All rows, when the API says; without it, a full page means there may be more. */
    total?: number
    to: (offset: number) => string
  } = $props()

  const l = locale()
  const previous = $derived(offset > 0)
  const next = $derived(total !== undefined ? offset + count < total : count === limit)
</script>

{#if previous || next || total !== undefined}
  <nav
    class="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-sm text-muted-foreground"
    aria-label={m.pages()}
  >
    <span class="num">
      {#if count === 0}
        {m.no_rows()}
      {:else if total !== undefined}
        {m.rows_of({ from: number(offset + 1, l), to: number(offset + count, l), total: number(total, l) })}
      {:else}
        {m.rows({ from: number(offset + 1, l), to: number(offset + count, l) })}
      {/if}
    </span>
    <div class="flex gap-2">
      <Button
        variant="secondary"
        size="sm"
        href={previous ? to(Math.max(0, offset - limit)) : undefined}
        aria-disabled={!previous}
        disabled={!previous}
        data-sveltekit-noscroll
      >
        <ChevronLeft class="rtl:rotate-180" />{m.previous()}
      </Button>
      <Button
        variant="secondary"
        size="sm"
        href={next ? to(offset + limit) : undefined}
        aria-disabled={!next}
        disabled={!next}
        data-sveltekit-noscroll
      >
        {m.next()}<ChevronRight class="rtl:rotate-180" />
      </Button>
    </div>
  </nav>
{/if}
