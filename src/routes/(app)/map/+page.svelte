<script lang="ts">
  import { page } from '$app/state'
  import { goto } from '$app/navigation'
  import PageHeader from '$lib/components/PageHeader.svelte'
  import Tabs from '$lib/components/Tabs.svelte'
  import Await from '$lib/components/ui/Await.svelte'
  import Card from '$lib/components/ui/Card.svelte'
  import Skeleton from '$lib/components/ui/Skeleton.svelte'
  import BinPanel from './BinPanel.svelte'
  import { catalog } from '$lib/catalog.svelte'
  import { daysUntil, day, number, percent } from '$lib/format'
  import { locale, nameOf } from '$lib/i18n'
  import { storageLabel } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'
  import { cn, withQuery } from '$lib/utils'
  import type { Schemas } from '$lib/api/client'

  type Bin = Schemas['WarehouseBinsRow']

  let { data } = $props()
  const l = locale()

  // Follows ?bin= in the address, and is set straight away on a click before the address catches up.
  let selected = $derived<number | null>(data.bin ?? null)

  function open(id: number | null) {
    selected = id
    void goto(withQuery(page.url, { bin: id ?? undefined }), {
      replaceState: true,
      noScroll: true,
      keepFocus: true,
    })
  }

  const modes = $derived([
    { value: 'fill' as const, label: m.map_fill() },
    { value: 'picks' as const, label: m.map_picks() },
    { value: 'expiry' as const, label: m.map_expiry() },
  ])

  /** 0 (nothing) to 5 (most), for the heat colours. */
  function heat(bin: Bin, busiest: number): number {
    if (data.mode === 'fill') {
      if (!bin.units) return 0
      const share = bin.capacity ? bin.units / bin.capacity : 0.5
      return Math.min(5, 1 + Math.floor(share * 5))
    }
    if (data.mode === 'picks') {
      if (!bin.picks30d) return 0
      return Math.min(5, 1 + Math.floor((bin.picks30d / Math.max(1, busiest)) * 5))
    }
    return 0
  }

  function expiryClass(bin: Bin): string {
    if (!bin.nextExpiry) return 'bg-[var(--heat-0)]'
    const left = daysUntil(bin.nextExpiry)
    if (left < 0) return 'bg-danger'
    if (left <= 30) return 'bg-accent'
    if (left <= 90) return 'bg-[var(--heat-2)]'
    return 'bg-[var(--heat-1)]'
  }

  function describe(bin: Bin): string {
    const parts = [bin.code, m.units_n({ units: number(bin.units, l) })]
    if (bin.capacity) parts.push(m.full_share({ share: percent(bin.units / bin.capacity, l, 0) }))
    if (bin.picks30d) parts.push(m.picks_n({ picks: number(bin.picks30d, l) }))
    if (bin.nextExpiry) parts.push(m.expires_on({ date: day(bin.nextExpiry, l) }))
    if (bin.blocked) parts.push(m.bin_blocked())
    if (bin.onHold) parts.push(m.bin_on_hold())
    return parts.join(', ')
  }

  function layout(map: Schemas['WarehouseMap']) {
    const racks = map.bins.filter((b) => b.aisle !== null && b.bay !== null)
    const busiest = Math.max(0, ...racks.map((b) => b.picks30d))
    const zones = map.zones
      .map((zone) => {
        const bins = racks.filter((b) => b.zoneId === zone.id)
        const aisles = [...new Set(bins.map((b) => b.aisle!))].sort((a, b) => a - b)
        const bays = Math.max(0, ...bins.map((b) => b.bay!))
        const levels = Math.max(1, ...bins.map((b) => b.level ?? 1))
        const used = bins.filter((b) => b.units > 0).length
        const units = bins.reduce((sum, b) => sum + b.units, 0)
        const at = (aisle: number, bay: number, level: number) =>
          bins.find((b) => b.aisle === aisle && b.bay === bay && (b.level ?? 1) === level)
        return { zone, bins, aisles, bays, levels, used, units, at }
      })
      .filter((z) => z.bins.length > 0)
    const others = map.bins.filter((b) => b.aisle === null || b.bay === null)
    return { zones, others, busiest }
  }
</script>

<PageHeader title={m.nav_map()} description={m.map_hint()}>
  {#snippet actions()}
    <Tabs
      label={m.map_show()}
      options={modes}
      value={data.mode}
      to={(v) => withQuery(page.url, { show: v === 'fill' ? undefined : v })}
    />
  {/snippet}
</PageHeader>

<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
  <Tabs
    label={m.warehouse()}
    options={catalog.warehouses.map((w) => ({ value: String(w.id), label: `${w.code} · ${nameOf(w)}` }))}
    value={String(data.id)}
    to={(v) => withQuery(page.url, { warehouse: v, bin: undefined })}
  />
  <div class="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-muted-foreground" data-map-legend>
    {#if data.mode === 'expiry'}
      <span class="inline-flex items-center gap-1.5">
        <span class="size-3 rounded-sm bg-danger"></span>{m.map_expired()}
      </span>
      <span class="inline-flex items-center gap-1.5">
        <span class="size-3 rounded-sm bg-accent"></span>{m.map_within_30()}
      </span>
      <span class="inline-flex items-center gap-1.5">
        <span class="size-3 rounded-sm bg-[var(--heat-2)]"></span>{m.map_within_90()}
      </span>
      <span class="inline-flex items-center gap-1.5">
        <span class="size-3 rounded-sm bg-[var(--heat-1)]"></span>{m.map_later()}
      </span>
    {:else}
      <span>{data.mode === 'fill' ? m.map_empty() : m.map_quiet()}</span>
      <span class="flex overflow-hidden rounded-sm" aria-hidden="true">
        {#each [0, 1, 2, 3, 4, 5] as h (h)}<span class="h-3 w-5" style:background="var(--heat-{h})"
          ></span>{/each}
      </span>
      <span>{data.mode === 'fill' ? m.map_full() : m.map_busy()}</span>
    {/if}
    <span class="inline-flex items-center gap-1.5">
      <span class="hatch size-3 rounded-sm border border-danger"></span>{m.bin_blocked()}
    </span>
    <span class="inline-flex items-center gap-1.5">
      <span class="size-3 rounded-sm ring-2 ring-danger ring-inset"></span>{m.bin_on_hold()}
    </span>
  </div>
</div>

<Await promise={data.map}>
  {#snippet loading()}
    <div class="grid gap-4">
      {#each Array(3) as _, i (i)}<Skeleton class="h-48 rounded-xl" />{/each}
    </div>
  {/snippet}
  {#snippet children(map)}
    {const plan = $derived(layout(map))}
    <div class="grid gap-4" data-bin-map>
      {#each plan.zones as z (z.zone.id)}
        <Card
          title={`${z.zone.code} · ${nameOf(z.zone)}`}
          description={m.zone_line({
            storage: storageLabel(z.zone.storage),
            used: number(z.used, l),
            bins: number(z.bins.length, l),
            units: number(z.units, l),
          })}
        >
          <div class="scroll-thin overflow-x-auto pb-1">
            <div class="inline-flex min-w-full flex-col gap-2.5">
              {#each z.aisles as aisle (aisle)}
                <div class="flex items-center gap-3">
                  <span class="w-16 shrink-0 text-[13px] text-muted-foreground">
                    {m.aisle_n({ n: aisle })}
                  </span>
                  <div
                    class="grid flex-1 grid-cols-[repeat(var(--bays),minmax(2.25rem,1fr))] gap-1.5 max-sm:grid-cols-[repeat(var(--bays),minmax(2.75rem,1fr))]"
                    style:--bays={z.bays}
                  >
                    {#each Array.from({ length: z.bays }, (_, i) => i + 1) as bay (bay)}
                      <div class="flex flex-col-reverse gap-1">
                        {#each Array.from({ length: z.levels }, (_, i) => i + 1) as level (level)}
                          {const bin = $derived(z.at(aisle, bay, level))}
                          {#if bin}
                            <button
                              type="button"
                              class={cn(
                                'h-7 w-full rounded-[5px] border border-black/5 transition outline-offset-2 hover:-translate-y-0.5 hover:shadow-md max-sm:h-11 dark:border-white/5',
                                data.mode === 'expiry' && expiryClass(bin),
                                bin.blocked && 'hatch border-danger',
                                bin.onHold && 'ring-2 ring-danger ring-inset',
                                selected === bin.id && 'outline-2 outline-foreground',
                              )}
                              style:background={data.mode !== 'expiry' && !bin.blocked
                                ? `var(--heat-${heat(bin, plan.busiest)})`
                                : undefined}
                              title={describe(bin)}
                              aria-label={describe(bin)}
                              onclick={() => open(bin.id)}
                              data-bin={bin.code}
                            ></button>
                          {:else}
                            <span
                              class="h-7 w-full rounded-[5px] border border-dashed border-border/60 max-sm:h-11"
                              aria-hidden="true"
                            ></span>
                          {/if}
                        {/each}
                      </div>
                    {/each}
                  </div>
                </div>
              {/each}
            </div>
          </div>
        </Card>
      {/each}
      {#if plan.others.length}
        <Card title={m.map_docks()} description={m.map_docks_hint()}>
          <ul class="flex flex-wrap gap-2">
            {#each plan.others as bin (bin.id)}
              <li>
                <button
                  type="button"
                  class="inline-flex min-h-10 items-center gap-2 rounded-lg border bg-muted/50 px-3 text-sm hover:border-primary/40 max-md:min-h-11"
                  onclick={() => open(bin.id)}
                  data-bin={bin.code}
                >
                  <span class="num font-medium">{bin.code}</span>
                  <span class="num text-muted-foreground">{number(bin.units, l)}</span>
                </button>
              </li>
            {/each}
          </ul>
        </Card>
      {/if}
    </div>
  {/snippet}
</Await>

{#if selected !== null}
  <BinPanel id={selected} onclose={() => open(null)} />
{/if}
