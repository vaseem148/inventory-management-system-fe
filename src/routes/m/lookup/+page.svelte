<script lang="ts">
  import Scanner from '$lib/components/Scanner.svelte'
  import StatusBadge from '$lib/components/StatusBadge.svelte'
  import Badge from '$lib/components/ui/Badge.svelte'
  import Empty from '$lib/components/ui/Empty.svelte'
  import Skeleton from '$lib/components/ui/Skeleton.svelte'
  import { api, data, type Schemas } from '$lib/api/client'
  import { day, number } from '$lib/format'
  import { catalog } from '$lib/catalog.svelte'
  import { href, joined, locale, nameOf } from '$lib/i18n'
  import { problemText, unitLabel, zoneLabel } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'
  import { ApiError } from '$lib/problem'

  const l = locale()

  class Superseded extends Error {}

  let code = $state('')
  let busy = $state(false)
  let problem = $state('')
  let found = $state<Schemas['Lookup'] | null>(null)
  let item = $state<Schemas['ItemDetail'] | null>(null)
  let bin = $state<Schemas['LocationDetail'] | null>(null)
  let recent = $state<string[]>([])

  let asked = 0

  async function look(scanned: string) {
    // A slow answer to the code before must not cover this one.
    const mine = ++asked
    const latest = <T,>(value: T): T => {
      if (mine !== asked) throw new Superseded()
      return value
    }
    code = scanned
    busy = true
    problem = ''
    found = item = bin = null
    recent = [scanned, ...recent.filter((c) => c !== scanned)].slice(0, 5)
    try {
      found = latest(await data(api.GET('/api/lookup', { params: { query: { code: scanned } } })))
      if (found.item)
        item = latest(await data(api.GET('/api/items/{id}', { params: { path: { id: found.item.id } } })))
      if (found.location)
        bin = latest(
          await data(api.GET('/api/locations/{id}', { params: { path: { id: found.location.id } } })),
        )
    } catch (error) {
      if (error instanceof Superseded) return
      problem =
        error instanceof ApiError ? problemText(error.code, error.message, l).title : m.m_lookup_offline()
    } finally {
      if (mine === asked) busy = false
    }
  }
</script>

<svelte:head><title>{m.m_lookup()} · {m.the_system()}</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">{m.m_lookup()}</h1>
<p class="mt-1 text-sm text-muted-foreground">{m.m_lookup_hint()}</p>

<div class="mt-4"><Scanner onscan={look} /></div>

{#if recent.length > 1}
  <div class="mt-3 flex flex-wrap gap-2">
    {#each recent.slice(1) as c (c)}
      <button
        type="button"
        class="num min-h-11 rounded-full border bg-card px-3 text-sm"
        onclick={() => look(c)}
      >
        {c}
      </button>
    {/each}
  </div>
{/if}

<div class="mt-4" data-lookup-result>
  {#if busy}
    <Skeleton class="h-48 rounded-2xl" />
  {:else if problem}
    <Empty tone="error" title={m.error_load()} text={problem} />
  {:else if found}
    {#if found.kind === 'unknown'}
      <Empty title={m.m_scan_nothing({ code })} />
    {/if}
    {#if found.item}
      <section class="rounded-2xl border bg-card p-4 shadow-soft" data-lookup-item={found.item.sku}>
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h2 class="text-lg font-semibold">{nameOf(found.item)}</h2>
            <p class="num text-[13px] text-muted-foreground">{found.item.sku}</p>
          </div>
          {#if found.kind === 'pack'}<Badge tone="accent">
              {m.m_pack_of({ pack: unitLabel(found.item.packName), qty: number(found.item.perScan, l) })}
            </Badge>{/if}
        </div>
        {#if item}
          <dl class="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
            <div class="rounded-lg bg-muted/60 p-2">
              <dt class="text-[13px] text-muted-foreground">{m.col_on_hand()}</dt>
              <dd class="num font-semibold">{number(item.onHand, l)}</dd>
            </div>
            <div class="rounded-lg bg-muted/60 p-2">
              <dt class="text-[13px] text-muted-foreground">{m.col_available()}</dt>
              <dd class="num font-semibold">{number(item.available, l)}</dd>
            </div>
            <div class="rounded-lg bg-muted/60 p-2">
              <dt class="text-[13px] text-muted-foreground">{m.in_transit()}</dt>
              <dd class="num font-semibold">{number(item.inTransit, l)}</dd>
            </div>
          </dl>
          <ul class="mt-3 divide-y text-sm">
            {#each item.stock.filter((s) => s.onHand > 0).slice(0, 10) as s (`${s.locationId}-${s.lotId}`)}
              <li class="flex items-center justify-between gap-3 py-2">
                <span class="min-w-0">
                  <span class="num block font-medium">{s.locationCode}</span>
                  {#if s.lotCode}<span class="num block text-[13px] text-muted-foreground">
                      {joined([s.lotCode, s.expiresOn && day(s.expiresOn, l)])}
                    </span>{/if}
                </span>
                <span class="num shrink-0">{number(s.onHand, l)}</span>
              </li>
            {/each}
          </ul>
          <a class="link mt-3 inline-block text-sm" href={href(`/items/${item.id}`)}>{m.m_open_desktop()}</a>
        {/if}
      </section>
    {/if}
    {#if bin}
      <section class="mt-3 rounded-2xl border bg-card p-4 shadow-soft" data-lookup-bin={bin.code}>
        <div class="flex items-center justify-between gap-3">
          <h2 class="num text-lg font-semibold">{bin.code}</h2>
          {#if bin.blocked}<Badge tone="danger">{m.bin_blocked()}</Badge>{/if}
        </div>
        <p class="text-[13px] text-muted-foreground">
          {[catalog.warehouseName(bin.warehouseId, bin.warehouseName ?? ''), zoneLabel(bin.zoneName)]
            .filter(Boolean)
            .join(' · ')}
        </p>
        {#if bin.contents.length === 0}
          <p class="mt-3 text-sm text-muted-foreground">{m.bin_empty()}</p>
        {:else}
          <ul class="mt-3 divide-y text-sm">
            {#each bin.contents as c (`${c.itemId}-${c.lotId}`)}
              <li class="flex items-center justify-between gap-3 py-2">
                <span class="min-w-0">
                  <span class="block truncate font-medium">{nameOf(c)}</span>
                  <span class="num block text-[13px] text-muted-foreground">
                    {c.sku}{c.lotCode ? ` · ${c.lotCode}` : ''}
                  </span>
                </span>
                <span class="num shrink-0">{number(c.onHand, l)}</span>
              </li>
            {/each}
          </ul>
        {/if}
      </section>
    {/if}
    {#if found.lots?.length}
      <section class="mt-3 rounded-2xl border bg-card p-4 shadow-soft">
        <h2 class="text-lg font-semibold">{m.lots()}</h2>
        <ul class="mt-2 divide-y text-sm">
          {#each found.lots as lot (lot.id)}
            <li class="flex items-center justify-between gap-3 py-2">
              <span class="min-w-0">
                <span class="num block font-medium">{lot.code}</span>
                <span class="block truncate text-[13px] text-muted-foreground">
                  {joined([nameOf(lot), lot.expiresOn && day(lot.expiresOn, l)])}
                </span>
              </span>
              <StatusBadge kind="lot" status={lot.status} />
            </li>
          {/each}
        </ul>
      </section>
    {/if}
    {#if found.serial}
      <section class="mt-3 rounded-2xl border bg-card p-4 shadow-soft">
        <h2 class="num text-lg font-semibold">{found.serial.serial}</h2>
        <p class="text-sm">{nameOf(found.serial)}</p>
        <p class="num text-[13px] text-muted-foreground">{found.serial.locationCode}</p>
      </section>
    {/if}
  {/if}
</div>
