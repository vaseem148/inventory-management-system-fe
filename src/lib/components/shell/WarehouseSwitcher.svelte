<script lang="ts">
  import { goto, invalidate } from '$app/navigation'
  import { page } from '$app/state'
  import Warehouse from '@lucide/svelte/icons/warehouse'
  import { catalog } from '$lib/catalog.svelte'
  import { nameOf } from '$lib/i18n'
  import { m } from '$lib/paraglide/messages'
  import { prefs } from '$lib/prefs.svelte'
  import { cn, withQuery } from '$lib/utils'

  /** `all`: offer "All warehouses" (desktop); the phone screens always work in one. */
  let { all = true, class: className }: { all?: boolean; class?: string } = $props()

  function choose(event: Event) {
    const value = (event.currentTarget as HTMLSelectElement).value
    prefs.warehouse = value ? Number(value) : null
    // The third page of one warehouse is not the third page of another; and the choice here beats a link's.
    const plain = withQuery(page.url, {
      offset: undefined,
      before: undefined,
      warehouse: undefined,
      bin: undefined,
    })
    if (plain === page.url.pathname + page.url.search) void invalidate('app:data')
    else void goto(plain, { noScroll: true })
  }
</script>

<label class={cn('relative flex items-center', className)}>
  <span class="sr-only">{m.warehouse()}</span>
  <Warehouse class="pointer-events-none absolute start-3 size-4 text-muted-foreground max-sm:hidden" />
  <select
    class="input cursor-pointer truncate font-medium max-md:text-sm max-sm:ps-2.5 max-sm:pe-5 sm:ps-9"
    value={prefs.warehouse ?? ''}
    onchange={choose}
  >
    {#if all}<option value="">{m.all_warehouses()}</option>{/if}
    {#each catalog.warehouses as w (w.id)}
      <option value={w.id}>{w.code} · {nameOf(w)}</option>
    {/each}
  </select>
</label>
