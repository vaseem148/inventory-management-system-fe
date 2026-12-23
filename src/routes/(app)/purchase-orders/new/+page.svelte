<script lang="ts">
  import { goto } from '$app/navigation'
  import { page } from '$app/state'
  import Plus from '@lucide/svelte/icons/plus'
  import Trash from '@lucide/svelte/icons/trash'
  import PageHeader from '$lib/components/PageHeader.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Card from '$lib/components/ui/Card.svelte'
  import Empty from '$lib/components/ui/Empty.svelte'
  import { toast } from 'svelte-sonner'
  import { act } from '$lib/act'
  import { api, data, type Schemas } from '$lib/api/client'
  import { catalog } from '$lib/catalog.svelte'
  import { addDays, dubaiToday, money, number } from '$lib/format'
  import { href, locale, nameOf } from '$lib/i18n'
  import { m } from '$lib/paraglide/messages'
  import { prefs } from '$lib/prefs.svelte'
  import { session } from '$lib/session.svelte'
  import { intParam } from '$lib/utils'

  type Offer = Schemas['SupplierItemsRow']
  interface Line {
    offer: Offer
    qty: number
    price: number
  }

  const l = locale()
  const wanted = intParam(page.url, 'item')

  let supplierId = $state(String(intParam(page.url, 'supplier') ?? ''))
  let warehouseId = $state(
    String(intParam(page.url, 'warehouse') ?? prefs.warehouse ?? catalog.warehouses[0]?.id ?? ''),
  )
  let expectedOn = $state(addDays(dubaiToday(), 7))
  let notes = $state('')
  let offers = $state<Offer[]>([])
  let adding = $state('')
  let lines = $state<Line[]>([])
  let busy = $state(false)

  const supplier = $derived(catalog.suppliers.find((s) => String(s.id) === supplierId))
  // Like the API: whole fils per unit, and the VAT rounded line by line.
  const fils = (line: Line) => (line.qty || 0) * Math.round((line.price || 0) * 100)
  const subtotal = $derived(lines.reduce((sum, line) => sum + fils(line), 0))
  const vat = $derived(lines.reduce((sum, line) => sum + Math.round(fils(line) * 0.05), 0))
  const left = $derived(offers.filter((o) => !lines.some((line) => line.offer.itemId === o.itemId)))

  function add(offer: Offer) {
    lines.push({ offer, qty: Math.max(offer.moq, offer.packSize), price: offer.priceFils / 100 })
  }

  let loaded = ''
  $effect(() => {
    const id = Number(supplierId)
    if (!id || loaded === supplierId) return
    loaded = supplierId
    lines = []
    offers = []
    adding = ''
    data(api.GET('/api/suppliers/{id}', { params: { path: { id } } })).then(
      (detail) => {
        // The offers of a supplier chosen before must not come in late.
        if (Number(supplierId) !== id) return
        offers = detail.items
        expectedOn = addDays(dubaiToday(), detail.leadTimeDays)
        const first = detail.items.find((o) => o.itemId === wanted)
        if (first && lines.length === 0) add(first)
      },
      () => {
        if (Number(supplierId) !== id) return
        loaded = ''
        supplierId = ''
        toast.error(m.error_load())
      },
    )
  })

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    if (lines.length === 0) return
    busy = true
    const body: Schemas['POInput'] = {
      supplierId: Number(supplierId),
      warehouseId: Number(warehouseId),
      expectedOn: expectedOn || undefined,
      notes: notes.trim() || undefined,
      lines: lines.map((line) => ({
        itemId: line.offer.itemId,
        qty: line.qty,
        unitPriceFils: Math.round(line.price * 100),
      })),
    }
    const po = await act(
      (key) =>
        data(api.POST('/api/purchase-orders', { params: { header: { 'Idempotency-Key': key } }, body })),
      { success: (po) => m.po_created_done({ number: po.number }), refresh: false },
    )
    if (po) await goto(href(`/purchase-orders/${po.id}`))
    // Only now: a second click while the page changes would save the same order again.
    busy = false
  }
</script>

<PageHeader title={m.po_new()} description={m.po_new_hint()}>
  {#snippet eyebrow()}
    <a href={href('/purchase-orders')} class="link">{m.nav_purchase_orders()}</a>
  {/snippet}
</PageHeader>

{#if !session.can('admin', 'manager')}
  <div class="rounded-xl border bg-card"><Empty title={m.err_forbidden()} text={m.managers_only()} /></div>
{:else}
  <form class="grid gap-4 xl:grid-cols-3" onsubmit={submit} data-po-form>
    <Card class="xl:col-span-2" title={m.col_lines()}>
      {#if !supplier}
        <p class="text-sm text-muted-foreground">{m.po_pick_supplier()}</p>
      {:else}
        {#if lines.length === 0}
          <p class="mb-4 text-sm text-muted-foreground">{m.po_no_lines()}</p>
        {:else}
          <ul class="mb-4 divide-y rounded-lg border">
            {#each lines as line, i (line.offer.itemId)}
              {const off = $derived(line.qty < line.offer.moq || line.qty % line.offer.packSize !== 0)}
              <li
                class="grid gap-3 p-3 sm:grid-cols-[minmax(0,1fr)_8rem_8rem_auto] sm:items-end"
                data-po-line={line.offer.sku}
              >
                <div class="min-w-0">
                  <p class="truncate font-medium">{nameOf(line.offer)}</p>
                  <p class="num text-[13px] text-muted-foreground">
                    {line.offer.sku} · {m.moq_pack({ moq: line.offer.moq, pack: line.offer.packSize })}
                  </p>
                  {#if off}<p class="text-[13px] text-accent-foreground dark:text-warning">
                      {m.moq_warning()}
                    </p>{/if}
                </div>
                <label class="field">
                  <span>{m.col_qty()}</span>
                  <input
                    class="input num"
                    type="number"
                    min="1"
                    max="1000000"
                    step="1"
                    bind:value={line.qty}
                    required
                  />
                </label>
                <label class="field">
                  <span>{m.unit_price_aed()}</span>
                  <input
                    class="input num"
                    type="number"
                    min="0"
                    max="1000000"
                    step="0.01"
                    bind:value={line.price}
                    required
                  />
                </label>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={m.remove_line()}
                  onclick={() => lines.splice(i, 1)}
                >
                  <Trash />
                </Button>
              </li>
            {/each}
          </ul>
        {/if}
        <div class="flex flex-wrap items-end gap-2">
          <label class="field min-w-0 flex-1">
            <span>{m.add_item()}</span>
            <select class="input" bind:value={adding} data-po-add>
              <option value="">{m.choose()}</option>
              {#each left as offer (offer.itemId)}
                <option value={String(offer.itemId)}>
                  {nameOf(offer)} · {offer.sku}{offer.preferred ? ' ★' : ''}
                </option>
              {/each}
            </select>
          </label>
          <Button
            variant="secondary"
            disabled={!adding || lines.length >= 200}
            onclick={() => {
              const offer = offers.find((o) => String(o.itemId) === adding)
              if (offer) add(offer)
              adding = ''
            }}
          >
            <Plus />{m.add()}
          </Button>
        </div>
      {/if}
    </Card>

    <div class="grid content-start gap-4">
      <Card title={m.details()}>
        <div class="grid gap-4">
          <label class="field">
            <span>{m.supplier()}</span>
            <select class="input" bind:value={supplierId} required data-po-supplier>
              <option value="">{m.choose()}</option>
              {#each catalog.suppliers.filter((s) => s.active) as s (s.id)}<option value={String(s.id)}>
                  {nameOf(s)}
                </option>{/each}
            </select>
          </label>
          <label class="field">
            <span>{m.warehouse()}</span>
            <select class="input" bind:value={warehouseId} required>
              {#each catalog.warehouses as w (w.id)}<option value={String(w.id)}>
                  {w.code} · {nameOf(w)}
                </option>{/each}
            </select>
          </label>
          <label class="field">
            <span>{m.col_expected()}</span>
            <input class="input num" type="date" bind:value={expectedOn} min={dubaiToday()} />
          </label>
          <label class="field">
            <span>{m.note()}</span>
            <textarea class="input" bind:value={notes} rows="2" maxlength="2000"></textarea>
          </label>
        </div>
      </Card>
      <Card>
        <dl class="grid grid-cols-[1fr_auto] gap-y-1 text-sm">
          <dt class="text-muted-foreground">{m.subtotal()}</dt>
          <dd class="num text-end">{money(subtotal, l)}</dd>
          <dt class="text-muted-foreground">{m.vat_5()}</dt>
          <dd class="num text-end">{money(vat, l)}</dd>
          <dt class="font-semibold">{m.col_total()}</dt>
          <dd class="num text-end font-semibold" data-po-form-total>{money(subtotal + vat, l)}</dd>
        </dl>
        <p class="mt-2 text-[13px] text-muted-foreground">
          {m.lines_n({ count: lines.length, n: number(lines.length, l) })}
        </p>
        <Button type="submit" class="mt-4 w-full" disabled={busy || lines.length === 0} data-po-save>
          {m.po_save_draft()}
        </Button>
      </Card>
    </div>
  </form>
{/if}
