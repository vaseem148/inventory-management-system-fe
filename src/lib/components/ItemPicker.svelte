<script lang="ts">
  import { onDestroy } from 'svelte'
  import Search from '@lucide/svelte/icons/search'
  import { api, data, type Schemas } from '$lib/api/client'
  import { number } from '$lib/format'
  import { locale, nameOf } from '$lib/i18n'
  import { m } from '$lib/paraglide/messages'

  type Item = Schemas['ListItemsRow']

  /** Finds an item by name, SKU or barcode and hands it over; the field empties for the next one. */
  let {
    onpick,
    label = m.add_item(),
    warehouse,
    id = 'item-picker',
  }: { onpick: (item: Item) => void; label?: string; warehouse?: number; id?: string } = $props()

  const l = locale()
  let query = $state('')
  let results = $state<Item[]>([])
  let open = $state(false)
  let active = $state(0)
  let timer: ReturnType<typeof setTimeout> | undefined
  let asked = 0

  onDestroy(() => clearTimeout(timer))

  function search(text: string) {
    clearTimeout(timer)
    // Whatever is still on its way answers an older question.
    const mine = ++asked
    if (text.trim().length < 2) {
      results = []
      open = false
      return
    }
    timer = setTimeout(async () => {
      try {
        const page = await data(
          api.GET('/api/items', { params: { query: { q: text.trim(), limit: 8, warehouse } } }),
        )
        if (mine !== asked) return
        results = page.items
        active = 0
        open = true
      } catch {
        if (mine === asked) results = []
      }
    }, 200)
  }

  function pick(item: Item) {
    asked++
    clearTimeout(timer)
    onpick(item)
    query = ''
    results = []
    open = false
  }

  function key(event: KeyboardEvent) {
    if (!open || results.length === 0) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      active = (active + 1) % results.length
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      active = (active - 1 + results.length) % results.length
    } else if (event.key === 'Enter') {
      event.preventDefault()
      pick(results[active])
    } else if (event.key === 'Escape') {
      open = false
    }
  }
</script>

<div class="relative">
  <label class="field" for={id}>
    <span>{label}</span>
  </label>
  <div class="relative mt-1.5">
    <Search
      class="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
    />
    <input
      {id}
      class="input ps-9"
      type="search"
      autocomplete="off"
      placeholder={m.item_search_placeholder()}
      role="combobox"
      aria-expanded={open}
      aria-controls="{id}-list"
      aria-autocomplete="list"
      aria-activedescendant={open && results[active] ? `${id}-${results[active].id}` : undefined}
      bind:value={query}
      oninput={() => search(query)}
      onkeydown={key}
      onblur={() => setTimeout(() => (open = false), 150)}
      data-item-picker
    />
  </div>
  {#if open}
    <ul
      id="{id}-list"
      role="listbox"
      class="scroll-thin absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-lg border bg-popover p-1 shadow-xl"
    >
      {#each results as item, i (item.id)}
        <li
          id="{id}-{item.id}"
          role="option"
          aria-selected={i === active}
          class="flex cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-sm aria-selected:bg-muted"
          onmousedown={(event) => {
            event.preventDefault()
            pick(item)
          }}
          onmouseenter={() => (active = i)}
        >
          <span class="min-w-0">
            <span class="block truncate font-medium">{nameOf(item)}</span>
            <span class="num block text-[13px] text-muted-foreground">{item.sku}</span>
          </span>
          <span class="num shrink-0 text-[13px] text-muted-foreground">
            {m.on_hand_short({ qty: number(item.onHand, l) })}
          </span>
        </li>
      {:else}
        <li class="px-3 py-2 text-sm text-muted-foreground">{m.palette_empty()}</li>
      {/each}
    </ul>
  {/if}
</div>
