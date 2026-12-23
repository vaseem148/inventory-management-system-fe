<script lang="ts">
  import { tick } from 'svelte'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import CloudUpload from '@lucide/svelte/icons/cloud-upload'
  import PackageCheck from '@lucide/svelte/icons/package-check'
  import OldList from '$lib/components/OldList.svelte'
  import Refused from '$lib/components/Refused.svelte'
  import Scanner from '$lib/components/Scanner.svelte'
  import Badge from '$lib/components/ui/Badge.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Empty from '$lib/components/ui/Empty.svelte'
  import Skeleton from '$lib/components/ui/Skeleton.svelte'
  import { api, data as get, type Schemas } from '$lib/api/client'
  import { catalog } from '$lib/catalog.svelte'
  import { addDays, day, dubaiToday, number } from '$lib/format'
  import { href, locale, nameOf } from '$lib/i18n'
  import { putawayWhy, unitLabel } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'
  import type { OutboxEntry } from '$lib/outbox'
  import { prefs } from '$lib/prefs.svelte'
  import { session } from '$lib/session.svelte'
  import { status } from '$lib/status.svelte'
  import { sync } from '$lib/sync.svelte'
  import { cn } from '$lib/utils'

  type Line = Schemas['POLine']

  let { data } = $props()
  const l = locale()

  let orders = $state<Schemas['ListPurchaseOrdersRow'][] | null>(null)
  let loaded = $state<Schemas['PurchaseOrder'] | null>(null)
  const po = $derived(loaded?.id === data.id ? loaded : null)
  let failed = $state(false)
  let current = $state<number | null>(null)
  let qty = $state(0)
  let lotCode = $state('')
  let expiresOn = $state('')
  let bin = $state('')
  let bins = $state<Schemas['PutawaySuggestionRow'][]>([])
  let note = $state('')
  let busy = $state(false)
  /** When the order on screen was asked for: what was received after that is not in it yet. */
  let asked = $state(0)
  let old = $state<{ list: number | null; order: number | null }>({ list: null, order: null })

  $effect(() => {
    let alive = true
    const fail = () => {
      if (alive) failed = true
    }
    data.orders.then((answer) => {
      if (!alive) return
      orders = answer.value
      old.list = answer.old ? answer.asked : null
    }, fail)
    data.po?.then((answer) => {
      if (!alive) return
      loaded = answer.value
      asked = answer.asked
      old.order = answer.old ? answer.asked : null
    }, fail)
    return () => {
      alive = false
      failed = false
    }
  })

  const scope = $derived(`receive:${data.id}`)
  $effect(() => {
    // The switcher above shows the warehouse of the order, not the last choice.
    prefs.document = po?.warehouseId ?? null
    return () => (prefs.document = null)
  })
  $effect(() => {
    void data.id
    current = null
    note = ''
  })
  const perLine = (entries: OutboxEntry[]) =>
    entries.reduce<Record<number, number>>((sum, entry) => {
      for (const line of (entry.body as Schemas['ReceiptInput']).lines)
        sum[line.lineId] = (sum[line.lineId] ?? 0) + line.qty
      return sum
    }, {})
  // Received here and not in the order yet. A refused receipt is not among them, so its units are open again.
  const unsettled = $derived(perLine(sync.unsettled(scope, asked)))
  const queuedQty = $derived(perLine(sync.waiting(scope)))
  const remaining = (line: Line) => Math.max(0, line.remaining - (unsettled[line.id] ?? 0))
  const open = $derived((po?.lines ?? []).filter((line) => remaining(line) > 0))
  const line = $derived(open.find((x) => x.id === current))

  let form = $state<HTMLFormElement>()

  async function choose(next: Line) {
    current = next.id
    // The form opens above the list: a line far down must not leave the thumb with nothing to see.
    void tick().then(() => form?.scrollIntoView({ block: 'center' }))
    qty = remaining(next)
    lotCode = next.trackLots ? `L${dubaiToday().replaceAll('-', '').slice(2)}` : ''
    expiresOn = next.trackExpiry ? addDays(dubaiToday(), next.shelfLifeDays ?? 365) : ''
    bin = ''
    bins = []
    if (po) {
      const found = await get(
        api.GET('/api/putaway', { params: { query: { item: next.itemId, warehouse: po.warehouseId } } }),
      ).catch(() => [])
      // Another line may be open by now, or a bin already scanned.
      if (current !== next.id) return
      bins = found
      bin ||= found[0]?.code ?? ''
    }
  }

  async function scanned(code: string) {
    note = ''
    const found = open.find((x) => x.gtin === code || x.sku === code)
    if (found) return choose(found)
    if (line && /^[A-Z]{3}-/.test(code)) {
      bin = code
      return
    }
    note = m.m_scan_nothing({ code })
  }

  async function receive(event: SubmitEvent) {
    event.preventDefault()
    if (busy) return
    busy = true
    try {
      await save()
    } finally {
      busy = false
    }
  }

  async function save() {
    if (!po || !line) return
    const code = bin.trim().toUpperCase()
    let locationId: number | undefined
    if (code) {
      locationId = bins.find((b) => b.code === code)?.id
      if (!locationId) {
        const found = await get(api.GET('/api/lookup', { params: { query: { code } } })).catch(() => null)
        locationId = found?.location?.id
        if (!locationId) {
          note = found ? m.bin_unknown({ code }) : m.m_bin_offline()
          return
        }
      }
    }
    const body: Schemas['ReceiptInput'] = {
      lines: [
        {
          lineId: line.id,
          qty,
          lotCode: line.trackLots ? lotCode.trim() : undefined,
          expiresOn: line.trackExpiry ? expiresOn || undefined : undefined,
          locationId,
        },
      ],
    }
    const saved = await sync.queue({
      method: 'POST',
      path: `/api/purchase-orders/${po.id}/receive`,
      body,
      label: m.m_receive_label({ qty, sku: line.sku, number: po.number }),
      scope,
      slot: `receive:${line.id}`,
    })
    note = !saved ? m.m_not_saved() : status.online ? m.m_sent() : m.m_saved_offline()
    if (saved) current = null
  }
</script>

<svelte:head><title>{m.m_receive()} · {m.the_system()}</title></svelte:head>

<OldList at={data.id ? old.order : old.list} />
{#if !data.id}
  <h1 class="text-2xl font-semibold tracking-tight">{m.m_receive()}</h1>
  <p class="mt-1 text-sm text-muted-foreground">{m.m_receive_pick()}</p>
  {#if !orders}
    {#if failed}<Empty tone="error" title={m.error_load()} text={m.m_need_network()} />{:else}<Skeleton
        class="mt-4 h-40 rounded-2xl"
      />{/if}
  {:else if orders.length === 0}
    <Empty tone="done" title={m.receiving_none()} />
  {:else}
    <ul class="mt-4 divide-y rounded-2xl border bg-card">
      {#each orders as o (o.id)}
        <li>
          <a
            href={href(`/m/receive?id=${o.id}`)}
            class="flex min-h-16 items-center justify-between gap-3 px-4 py-3"
            data-phone-po={o.number}
          >
            <span class="min-w-0">
              <span class="num block font-semibold">{o.number}</span>
              <span class="block truncate text-[13px] text-muted-foreground">
                {catalog.supplierName(o.supplierId, o.supplierName)}
              </span>
              {#if o.expectedOn}<span class="block text-[13px] text-muted-foreground">
                  {m.expected_on({ date: day(o.expectedOn, l) })}
                </span>{/if}
            </span>
            <span class="flex items-center gap-2">
              <span class="num text-sm">{number(o.qtyReceived, l)}/{number(o.qtyOrdered, l)}</span>
              <ChevronRight class="size-5 text-muted-foreground rtl:rotate-180" />
            </span>
          </a>
        </li>
      {/each}
    </ul>
  {/if}
{:else if !po}
  {#if failed}<Empty tone="error" title={m.error_load()} text={m.m_need_network()} />{:else}<Skeleton
      class="h-72 rounded-2xl"
    />{/if}
{:else}
  <h1 class="num text-2xl font-semibold tracking-tight">{po.number}</h1>
  <p class="mt-1 text-sm text-muted-foreground">
    {catalog.supplierName(po.supplierId, po.supplierName)} · {m.m_left({ count: open.length })}
  </p>

  <div class="mt-4"><Scanner onscan={scanned} label={m.m_receive_scan()} /></div>
  {#if note}<p class="mt-3 rounded-lg bg-muted px-3 py-2 text-sm" role="status" data-receive-note>
      {note}
    </p>{/if}

  {#if line}
    <form
      bind:this={form}
      class="mt-4 grid gap-4 rounded-2xl border-2 border-primary/40 bg-card p-4 shadow-soft"
      onsubmit={receive}
      data-phone-receive={line.sku}
    >
      <div>
        <h2 class="text-lg font-semibold">{nameOf(line)}</h2>
        <p class="num text-[13px] text-muted-foreground">
          {line.sku}{line.gtin ? ` · ${line.gtin}` : ''} · {m.remaining_n({
            qty: number(remaining(line), l),
          })}
        </p>
        <Refused {scope} slot="receive:{line.id}" />
      </div>
      <label class="field">
        <span>{m.qty_receiving({ uom: unitLabel(line.uom) })}</span>
        <input
          class="input num h-12 text-lg"
          type="number"
          min="1"
          max={remaining(line)}
          bind:value={qty}
          inputmode="numeric"
          required
        />
      </label>
      {#if line.trackLots}
        <label class="field">
          <span>{m.col_lot()}</span><input class="input num h-12" bind:value={lotCode} required />
        </label>
      {/if}
      {#if line.trackExpiry}
        <label class="field">
          <span>{m.col_expiry()}</span><input
            class="input num h-12"
            type="date"
            bind:value={expiresOn}
            min={dubaiToday()}
          />
          <span class="text-[13px] font-normal text-muted-foreground">{m.expiry_known()}</span>
        </label>
      {/if}
      <label class="field">
        <span>{m.putaway_to()}</span>
        <input
          class="input num h-12"
          bind:value={bin}
          list="bins-{line.id}"
          placeholder={m.putaway_dock()}
          autocomplete="off"
        />
        <datalist id="bins-{line.id}">
          {#each bins as b (b.id)}<option value={b.code}>
              {putawayWhy(b.why)}
            </option>{/each}
        </datalist>
      </label>
      {#if line.trackSerials}<p class="text-sm text-accent-foreground dark:text-warning">
          {m.m_serials_desktop()}
        </p>{/if}
      <Button
        type="submit"
        size="lg"
        class="h-14 text-base"
        disabled={busy || line.trackSerials || !session.can('admin', 'manager', 'staff')}
        data-phone-receive-submit
      >
        <PackageCheck />{m.receive_now()}
      </Button>
    </form>
  {/if}

  <ul class="mt-4 grid gap-2" data-phone-lines>
    {#each po.lines as x (x.id)}
      {const waiting = $derived(queuedQty[x.id] ?? 0)}
      <li>
        <button
          type="button"
          class={cn(
            'flex min-h-16 w-full items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3 text-start',
            x.id === current && 'border-primary',
          )}
          disabled={remaining(x) === 0}
          onclick={() => choose(x)}
        >
          <span class="min-w-0">
            <span class="block truncate font-medium">{nameOf(x)}</span>
            <span class="num block text-[13px] text-muted-foreground">{x.sku}</span>
          </span>
          <span class="flex shrink-0 items-center gap-2">
            {#if sync.refused(scope, `receive:${x.id}`)}<Badge tone="danger">
                {m.sync_entry_failed()}
              </Badge>{/if}
            {#if waiting}<Badge tone="warning">
                <CloudUpload class="size-3.5" />{number(waiting, l)}
              </Badge>{/if}
            {#if remaining(x) === 0}<Badge tone="success">{m.done()}</Badge>{:else}<span class="num text-sm">
                {number(remaining(x), l)}
              </span>{/if}
          </span>
        </button>
      </li>
    {/each}
  </ul>
{/if}
