<script lang="ts">
  import { goto } from '$app/navigation'
  import X from '@lucide/svelte/icons/x'
  import ItemPicker from '$lib/components/ItemPicker.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Dialog from '$lib/components/ui/Dialog.svelte'
  import { toast } from 'svelte-sonner'
  import { act } from '$lib/act'
  import { api, data, type Schemas } from '$lib/api/client'
  import { number } from '$lib/format'
  import { catalog } from '$lib/catalog.svelte'
  import { href, locale, nameOf } from '$lib/i18n'
  import { countReason, storageLabel } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'
  import { prefs } from '$lib/prefs.svelte'

  type Reason = 'abc' | 'zone' | 'spot'

  /** Starts a count session: the ABC schedule, a whole zone, or a spot check of chosen items. */
  let { open = $bindable(false) }: { open?: boolean } = $props()

  const l = locale()
  let warehouse = $state(String(prefs.warehouse ?? catalog.warehouses[0]?.id ?? ''))
  let reason = $state<Reason>('abc')
  let blind = $state(true)
  let zone = $state('')
  let zones = $state<Schemas['Zone'][]>([])
  let items = $state<Schemas['ListItemsRow'][]>([])
  let maxLines = $state(25)
  let busy = $state(false)
  const reasons: Reason[] = ['abc', 'zone', 'spot']

  $effect(() => {
    const id = Number(warehouse)
    if (!id || reason !== 'zone') return
    let current = true
    zones = []
    zone = ''
    data(api.GET('/api/warehouses/{id}', { params: { path: { id } } })).then(
      (map) => {
        // The zones of the warehouse chosen before must not come in late.
        if (!current) return
        zones = map.zones.filter((z) => z.storage !== 'dock')
        zone = String(zones[0]?.id ?? '')
      },
      () => {
        if (current) toast.error(m.error_load())
      },
    )
    return () => {
      current = false
    }
  })

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    busy = true
    const body: Schemas['CountInput'] = {
      warehouseId: Number(warehouse),
      reason,
      blind,
      zoneId: reason === 'zone' && zone ? Number(zone) : undefined,
      itemIds: reason === 'spot' ? items.map((i) => i.id) : undefined,
      maxLines: reason === 'abc' ? maxLines : undefined,
    }
    const made = await act(
      (key) => data(api.POST('/api/counts', { params: { header: { 'Idempotency-Key': key } }, body })),
      {
        success: (c) => {
          const made = m.cc_created_done({
            number: c.number,
            lines: c.lines.length,
            n: number(c.lines.length, l),
          })
          const left = [
            c.placesInOtherCounts &&
              m.cc_left_out({ places: c.placesInOtherCounts, n: number(c.placesInOtherCounts, l) }),
            c.placesOverLimit &&
              m.cc_over_limit({ places: c.placesOverLimit, n: number(c.placesOverLimit, l) }),
          ].filter(Boolean)
          return left.length ? `${made}. ${left.join(' ')}` : made
        },
        refresh: false,
      },
    )
    if (made) {
      open = false
      items = []
      await goto(href(`/counts/${made.id}`))
    }
    // Only now: a second click while the page changes would start a count of the next places.
    busy = false
  }
</script>

<Dialog bind:open title={m.cc_new()} description={m.cc_new_hint()}>
  <form id="new-count" class="grid gap-4" onsubmit={submit} data-count-form>
    <label class="field">
      <span>{m.warehouse()}</span>
      <select class="input" bind:value={warehouse}>
        {#each catalog.warehouses as w (w.id)}<option value={String(w.id)}>
            {w.code} · {nameOf(w)}
          </option>{/each}
      </select>
    </label>
    <fieldset class="grid gap-2 sm:grid-cols-3">
      <legend class="mb-1.5 text-sm font-medium text-foreground/80">{m.reason()}</legend>
      {#each reasons as r (r)}
        <label
          class="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm has-checked:border-primary has-checked:bg-primary-soft/60"
        >
          <input
            type="radio"
            name="reason"
            value={r}
            bind:group={reason}
            class="accent-[var(--color-primary)]"
          />
          {countReason(r)}
        </label>
      {/each}
    </fieldset>
    {#if reason === 'abc'}
      <label class="field">
        <span>{m.cc_max_lines()}</span>
        <input class="input num" type="number" min="1" max="400" required bind:value={maxLines} />
      </label>
    {:else if reason === 'zone'}
      <label class="field">
        <span>{m.zone()}</span>
        <select class="input" bind:value={zone} required>
          {#each zones as z (z.id)}<option value={String(z.id)}>
              {z.code} · {nameOf(z)} ({storageLabel(z.storage)})
            </option>{/each}
        </select>
      </label>
    {:else}
      <ItemPicker
        id="count-item"
        warehouse={Number(warehouse)}
        onpick={(item) => {
          if (!items.some((i) => i.id === item.id)) items.push(item)
        }}
      />
      {#if items.length}
        <ul class="flex flex-wrap gap-2">
          {#each items as item, i (item.id)}
            <li class="inline-flex items-center gap-1 rounded-full border bg-muted/60 ps-3 pe-1 text-sm">
              {nameOf(item)}
              <button
                type="button"
                class="inline-flex size-7 items-center justify-center rounded-full hover:bg-muted"
                aria-label={m.remove_line()}
                onclick={() => items.splice(i, 1)}
              >
                <X class="size-3.5" />
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    {/if}
    <label class="flex min-h-11 items-start gap-3 rounded-lg border p-3 text-sm">
      <input type="checkbox" bind:checked={blind} class="mt-0.5 size-4 accent-[var(--color-primary)]" />
      <span>
        <span class="block font-medium">{m.blind_count()}</span><span
          class="block text-[13px] text-muted-foreground"
        >
          {m.blind_count_hint()}
        </span>
      </span>
    </label>
  </form>
  {#snippet footer()}
    <Button variant="secondary" onclick={() => (open = false)}>{m.cancel()}</Button>
    <Button
      type="submit"
      form="new-count"
      disabled={busy || (reason === 'spot' && items.length === 0)}
      data-count-save
    >
      {m.cc_start()}
    </Button>
  {/snippet}
</Dialog>
