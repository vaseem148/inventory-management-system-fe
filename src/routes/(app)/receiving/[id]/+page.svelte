<script lang="ts">
  import { goto } from '$app/navigation'
  import PackageCheck from '@lucide/svelte/icons/package-check'
  import PageHeader from '$lib/components/PageHeader.svelte'
  import StatusBadge from '$lib/components/StatusBadge.svelte'
  import Badge from '$lib/components/ui/Badge.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Card from '$lib/components/ui/Card.svelte'
  import Empty from '$lib/components/ui/Empty.svelte'
  import { act } from '$lib/act'
  import { api, data as get, type Schemas } from '$lib/api/client'
  import { addDays, day, dubaiToday, number, when } from '$lib/format'
  import { catalog } from '$lib/catalog.svelte'
  import { href, joined, locale, nameOf } from '$lib/i18n'
  import { itemName, putawayWhy, unitLabel } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'
  import { serialsIn } from '$lib/serials'
  import { session } from '$lib/session.svelte'

  let { data } = $props()
  const l = locale()

  interface LineForm {
    qty: number
    lotCode: string
    expiresOn: string
    locationId: string
    serials: string
  }

  const lotToday = `L${dubaiToday().replaceAll('-', '').slice(2)}`
  let form = $state<Record<number, LineForm>>({})
  let busy = $state(false)

  const open = $derived(data.po.lines.filter((line) => line.remaining > 0))
  const can = $derived(session.can('admin', 'manager', 'staff'))
  const arrived = $derived(open.some((line) => (form[line.id]?.qty ?? 0) > 0))

  $effect(() => {
    for (const line of open) {
      form[line.id] ??= {
        qty: line.remaining,
        lotCode: line.trackLots ? lotToday : '',
        expiresOn: line.trackExpiry ? addDays(dubaiToday(), line.shelfLifeDays ?? 365) : '',
        locationId: String(data.putaway[line.itemId]?.[0]?.id ?? ''),
        serials: '',
      }
    }
  })

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    const lines: Schemas['ReceiptLine'][] = open
      .filter((line) => (form[line.id]?.qty ?? 0) > 0)
      .map((line) => {
        const f = form[line.id]
        return {
          lineId: line.id,
          qty: f.qty,
          lotCode: line.trackLots ? f.lotCode.trim() || undefined : undefined,
          expiresOn: line.trackExpiry ? f.expiresOn || undefined : undefined,
          locationId: f.locationId ? Number(f.locationId) : undefined,
          serials: line.trackSerials ? serialsIn(f.serials) : undefined,
        }
      })
    if (lines.length === 0) return
    busy = true
    const id = data.po.id
    const done = await act(
      (key) =>
        get(
          api.POST('/api/purchase-orders/{id}/receive', {
            params: { path: { id }, header: { 'Idempotency-Key': key } },
            body: { lines },
          }),
        ),
      { success: m.received_done({ number: data.po.number }) },
    )
    busy = false
    if (done) {
      // What is still missing has not arrived yet: it starts at 0, so a second click books nothing more.
      for (const line of lines) form[line.lineId].qty = 0
      if (done.status === 'received') await goto(href('/receiving'))
    }
  }
</script>

<PageHeader
  title={m.receive_title({ number: data.po.number })}
  description={m.receive_desc({
    supplier: catalog.supplierName(data.po.supplierId, data.po.supplierName),
    warehouse: catalog.warehouseName(data.po.warehouseId, data.po.warehouseName),
  })}
>
  {#snippet eyebrow()}
    <a href={href('/receiving')} class="link">{m.nav_receiving()}</a>
    <span aria-hidden="true">/</span>
    <StatusBadge kind="po" status={data.po.status} />
    {#if data.po.expectedOn}<span>{m.expected_on({ date: day(data.po.expectedOn, l) })}</span>{/if}
  {/snippet}
</PageHeader>

{#if open.length === 0}
  <div class="rounded-xl border bg-card"><Empty tone="done" title={m.all_received()} /></div>
{:else}
  <form onsubmit={submit} data-receive-form>
    <ul class="grid gap-3">
      {#each open as line (line.id)}
        {const f = $derived(form[line.id])}
        {#if f}
          <li class="rounded-xl border bg-card p-4 shadow-soft" data-line={line.sku}>
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="min-w-0">
                <a class="link" href={href(`/items/${line.itemId}`)}>{nameOf(line)}</a>
                <p class="num text-[13px] text-muted-foreground">
                  {line.sku}{line.gtin ? ` · ${line.gtin}` : ''}
                </p>
              </div>
              <div class="flex flex-wrap gap-2 text-[13px]">
                <Badge>{m.ordered_n({ qty: number(line.qtyOrdered, l) })}</Badge>
                {#if line.qtyReceived}<Badge tone="success">
                    {m.received_n({ qty: number(line.qtyReceived, l) })}
                  </Badge>{/if}
                <Badge tone="accent">{m.remaining_n({ qty: number(line.remaining, l) })}</Badge>
              </div>
            </div>
            <div class="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_1.5fr]">
              <label class="field">
                <span>{m.qty_receiving({ uom: unitLabel(line.uom) })}</span>
                <input
                  class="input num"
                  type="number"
                  min="0"
                  max={line.remaining}
                  bind:value={f.qty}
                  disabled={!can}
                  data-qty
                />
              </label>
              {#if line.trackLots}
                <label class="field">
                  <span>{m.col_lot()}</span>
                  <input class="input num" bind:value={f.lotCode} required={f.qty > 0} disabled={!can} />
                </label>
              {/if}
              {#if line.trackExpiry}
                <label class="field">
                  <span>{m.col_expiry()}</span>
                  <input
                    class="input num"
                    type="date"
                    bind:value={f.expiresOn}
                    min={dubaiToday()}
                    disabled={!can}
                  />
                  <span class="text-[13px] font-normal text-muted-foreground">{m.expiry_known()}</span>
                </label>
              {/if}
              <label class="field">
                <span>{m.putaway_to()}</span>
                <select class="input" bind:value={f.locationId} disabled={!can}>
                  <option value="">{m.putaway_dock()}</option>
                  {#each data.putaway[line.itemId] ?? [] as bin (bin.id)}
                    <option value={String(bin.id)}>{bin.code} · {putawayWhy(bin.why)}</option>
                  {/each}
                </select>
              </label>
              {#if line.trackSerials}
                <label class="field sm:col-span-2 lg:col-span-4">
                  <span>{m.serials_hint({ qty: f.qty })}</span>
                  <textarea class="input num" bind:value={f.serials} rows="2" disabled={!can}></textarea>
                </label>
              {/if}
            </div>
          </li>
        {/if}
      {/each}
    </ul>
    {#if can}
      <div class="sticky bottom-0 mt-4 flex justify-end border-t bg-background/90 py-3 backdrop-blur">
        <Button type="submit" size="lg" disabled={busy || !arrived} data-receive-submit>
          <PackageCheck />{m.receive_now()}
        </Button>
      </div>
    {/if}
  </form>
{/if}

{#if data.po.receipts.length}
  <Card class="mt-6" title={m.receipts()} padded={false}>
    <div class="scroll-thin overflow-x-auto">
      <table class="table">
        <thead>
          <tr>
            <th>{m.col_when()}</th><th>{m.col_item()}</th><th class="text-end">{m.col_qty()}</th><th>
              {m.col_lot()}
            </th><th>{m.col_location()}</th><th>{m.col_by()}</th>
          </tr>
        </thead>
        <tbody>
          {#each data.po.receipts as r, i (i)}
            <tr>
              <td class="num whitespace-nowrap text-muted-foreground">{when(r.receivedAt, l)}</td>
              <td>{itemName(data.po.lines, r)} <span class="num text-muted-foreground">{r.sku}</span></td>
              <td class="num text-end">{number(r.qty, l)}</td>
              <td class="num">{joined([r.lotCode ?? '—', r.expiresOn && day(r.expiresOn, l)])}</td>
              <td class="num">{r.locationCode}</td>
              <td class="text-muted-foreground">{r.receivedByName ?? m.the_simulation()}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </Card>
{/if}
