<script lang="ts">
  import Ban from '@lucide/svelte/icons/ban'
  import Lock from '@lucide/svelte/icons/lock'
  import PackageCheck from '@lucide/svelte/icons/package-check'
  import Printer from '@lucide/svelte/icons/printer'
  import Send from '@lucide/svelte/icons/send'
  import PageHeader from '$lib/components/PageHeader.svelte'
  import StatusBadge from '$lib/components/StatusBadge.svelte'
  import Await from '$lib/components/ui/Await.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Card from '$lib/components/ui/Card.svelte'
  import Skeleton from '$lib/components/ui/Skeleton.svelte'
  import { ask } from '$lib/ask.svelte'
  import { act } from '$lib/act'
  import { api, data as get } from '$lib/api/client'
  import { day, money, number, when } from '$lib/format'
  import { catalog } from '$lib/catalog.svelte'
  import { href, joined, locale, nameOf } from '$lib/i18n'
  import { itemName, unitsLabel } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'
  import { session } from '$lib/session.svelte'

  let { data } = $props()
  const l = locale()
  let busy = $state(false)

  async function status(next: 'sent' | 'closed' | 'cancelled', success: string) {
    if (next === 'cancelled' && !(await ask({ title: m.po_cancel_confirm(), action: m.cancel_order() })))
      return
    busy = true
    const id = data.id
    await act(
      (key) =>
        get(
          api.POST('/api/purchase-orders/{id}/status', {
            params: { path: { id }, header: { 'Idempotency-Key': key } },
            body: { status: next },
          }),
        ),
      { success },
    )
    busy = false
  }
</script>

<Await promise={data.po} of={data.id}>
  {#snippet loading()}
    <Skeleton class="mb-6 h-16 w-1/2" /><Skeleton class="h-96 rounded-xl" />
  {/snippet}
  {#snippet children(po)}
    {const manager = $derived(session.can('admin', 'manager'))}
    <PageHeader
      title={po.number}
      description={m.po_desc({
        supplier: catalog.supplierName(po.supplierId, po.supplierName),
        warehouse: catalog.warehouseName(po.warehouseId, po.warehouseName),
      })}
    >
      {#snippet eyebrow()}
        <a href={href('/purchase-orders')} class="link">{m.nav_purchase_orders()}</a>
        <span aria-hidden="true">/</span>
        <StatusBadge kind="po" status={po.status} />
      {/snippet}
      {#snippet actions()}
        <Button variant="ghost" onclick={() => window.print()}><Printer />{m.print()}</Button>
        {#if manager && po.status === 'draft'}
          <Button
            variant="secondary"
            disabled={busy}
            onclick={() => status('cancelled', m.po_cancelled_done())}
          >
            <Ban />{m.cancel_order()}
          </Button>
          <Button
            disabled={busy}
            onclick={() => status('sent', m.po_sent_done({ number: po.number }))}
            data-po-send
          >
            <Send />{m.po_send()}
          </Button>
        {/if}
        {#if po.status === 'sent' || po.status === 'partial'}
          {#if manager && po.status === 'sent'}
            <Button
              variant="secondary"
              disabled={busy}
              onclick={() => status('cancelled', m.po_cancelled_done())}
            >
              <Ban />{m.cancel_order()}
            </Button>
          {/if}
          {#if manager && po.status === 'partial'}
            <Button
              variant="secondary"
              disabled={busy}
              onclick={() => status('closed', m.po_closed_done())}
              data-po-close
            >
              <Lock />{m.po_close()}
            </Button>
          {/if}
          {#if session.can('admin', 'manager', 'staff')}
            <Button href={href(`/receiving/${po.id}`)}><PackageCheck />{m.receive()}</Button>
          {/if}
        {/if}
        {#if manager && po.status === 'received'}
          <Button
            variant="secondary"
            disabled={busy}
            onclick={() => status('closed', m.po_closed_done())}
            data-po-close
          >
            <Lock />{m.po_close()}
          </Button>
        {/if}
      {/snippet}
    </PageHeader>

    <div class="grid gap-4 xl:grid-cols-3">
      <Card class="xl:col-span-2" title={m.col_lines()} padded={false}>
        <div class="scroll-thin overflow-x-auto">
          <table class="table" data-po-lines>
            <thead>
              <tr>
                <th>{m.col_item()}</th>
                <th class="text-end">{m.col_ordered()}</th>
                <th class="text-end">{m.col_received()}</th>
                <th class="text-end">{m.unit_price()}</th>
                <th class="text-end max-sm:hidden">{m.vat()}</th>
                <th class="text-end">{m.col_total()}</th>
              </tr>
            </thead>
            <tbody>
              {#each po.lines as line (line.id)}
                <tr>
                  <td>
                    <a class="link" href={href(`/items/${line.itemId}`)}>{nameOf(line)}</a>
                    <span class="num block text-[13px] text-muted-foreground">
                      {line.sku} · {m.pack_of({ qty: line.packSize })}
                    </span>
                  </td>
                  <td class="num text-end">
                    {number(line.qtyOrdered, l)}
                    <span class="text-muted-foreground">{unitsLabel(line.uom, line.qtyOrdered)}</span>
                  </td>
                  <td class="num text-end">{number(line.qtyReceived, l)}</td>
                  <td class="num text-end">{money(line.unitPriceFils, l)}</td>
                  <td class="num text-end text-muted-foreground max-sm:hidden">
                    {money(line.lineVatFils, l)}
                  </td>
                  <td class="num text-end font-medium">{money(line.lineTotalFils + line.lineVatFils, l)}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        <dl class="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 border-t px-5 py-4 text-sm">
          <dt class="text-muted-foreground">{m.subtotal()}</dt>
          <dd class="num text-end">{money(po.subtotalFils, l)}</dd>
          <dt class="text-muted-foreground">{m.vat_5()}</dt>
          <dd class="num text-end">{money(po.vatFils, l)}</dd>
          <dt class="font-semibold">{m.col_total()}</dt>
          <dd class="num text-end font-semibold" data-po-total>{money(po.totalFils, l)}</dd>
        </dl>
      </Card>
      <Card title={m.details()}>
        <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt class="text-muted-foreground">{m.supplier()}</dt>
          <dd class="text-end">
            {catalog.supplierName(po.supplierId, po.supplierName)}
            <span class="num text-muted-foreground">({po.supplierCode})</span>
          </dd>
          <dt class="text-muted-foreground">{m.email()}</dt>
          <dd class="num truncate text-end">{po.supplierEmail}</dd>
          <dt class="text-muted-foreground">{m.warehouse()}</dt>
          <dd class="text-end">{catalog.warehouseName(po.warehouseId, po.warehouseName)}</dd>
          <dt class="text-muted-foreground">{m.col_expected()}</dt>
          <dd class="num text-end">{po.expectedOn ? day(po.expectedOn, l) : '—'}</dd>
          <dt class="text-muted-foreground">{m.created()}</dt>
          <dd class="num text-end">{when(po.createdAt, l)}</dd>
          <dt class="text-muted-foreground">{m.created_by()}</dt>
          <dd class="text-end">
            {po.createdByName ?? (po.source === 'replenishment' ? m.po_suggested() : m.the_simulation())}
          </dd>
          {#if po.sentAt}<dt class="text-muted-foreground">{m.sent_at()}</dt>
            <dd class="num text-end">{when(po.sentAt, l)}</dd>{/if}
          {#if po.closedAt}<dt class="text-muted-foreground">{m.closed_at()}</dt>
            <dd class="num text-end">{when(po.closedAt, l)}</dd>{/if}
        </dl>
        {#if po.notes}<p class="mt-4 rounded-lg bg-muted/60 p-3 text-sm">{po.notes}</p>{/if}
      </Card>
    </div>

    {#if po.receipts.length}
      <Card class="mt-4" title={m.receipts()} padded={false}>
        <div class="scroll-thin overflow-x-auto">
          <table class="table" data-po-receipts>
            <thead>
              <tr>
                <th>{m.col_number()}</th><th>{m.col_when()}</th><th>{m.col_item()}</th><th class="text-end">
                  {m.col_qty()}
                </th><th>{m.col_lot()}</th><th>{m.col_location()}</th>
              </tr>
            </thead>
            <tbody>
              {#each po.receipts as r, i (i)}
                <tr>
                  <td class="num">{r.number}</td>
                  <td class="num whitespace-nowrap text-muted-foreground">{when(r.receivedAt, l)}</td>
                  <td>{itemName(po.lines, r)}</td>
                  <td class="num text-end">{number(r.qty, l)}</td>
                  <td class="num">{joined([r.lotCode ?? '—', r.expiresOn && day(r.expiresOn, l)])}</td>
                  <td class="num">{r.locationCode}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </Card>
    {/if}
  {/snippet}
</Await>
