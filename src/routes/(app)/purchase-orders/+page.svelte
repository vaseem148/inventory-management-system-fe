<script lang="ts">
  import { page } from '$app/state'
  import Plus from '@lucide/svelte/icons/plus'
  import Sparkles from '@lucide/svelte/icons/sparkles'
  import PageHeader from '$lib/components/PageHeader.svelte'
  import Pager from '$lib/components/Pager.svelte'
  import StatusBadge from '$lib/components/StatusBadge.svelte'
  import SearchBox from '$lib/components/SearchBox.svelte'
  import Tabs from '$lib/components/Tabs.svelte'
  import Await from '$lib/components/ui/Await.svelte'
  import Badge from '$lib/components/ui/Badge.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Empty from '$lib/components/ui/Empty.svelte'
  import Skeleton from '$lib/components/ui/Skeleton.svelte'
  import { catalog } from '$lib/catalog.svelte'
  import { day, money, number } from '$lib/format'
  import { href, locale } from '$lib/i18n'
  import { m } from '$lib/paraglide/messages'
  import { session } from '$lib/session.svelte'
  import { withQuery } from '$lib/utils'

  let { data } = $props()
  const l = locale()

  const views = [
    { value: 'open' as const, label: m.po_view_open() },
    { value: 'draft' as const, label: m.po_draft() },
    { value: 'received' as const, label: m.po_received() },
    { value: 'closed' as const, label: m.po_closed() },
    { value: 'cancelled' as const, label: m.status_cancelled() },
    { value: 'all' as const, label: m.filter_all() },
  ]
</script>

<PageHeader title={m.nav_purchase_orders()} description={m.po_hint()}>
  {#snippet actions()}
    {#if session.can('admin', 'manager')}
      <Button variant="secondary" href={href('/replenishment')}><Sparkles />{m.dash_replenish()}</Button>
      <Button href={href('/purchase-orders/new')} data-new-po><Plus />{m.po_new()}</Button>
    {/if}
  {/snippet}
</PageHeader>

<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
  <Tabs
    label={m.filter_label()}
    options={views}
    value={data.view}
    to={(v) => withQuery(page.url, { status: v === 'open' ? undefined : v, offset: undefined })}
  />
  <SearchBox class="w-full sm:w-72" label={m.po_search()} data-po-search />
</div>

<div class="overflow-hidden rounded-xl border bg-card shadow-soft">
  <Await promise={data.orders}>
    {#snippet loading()}<div class="space-y-2 p-4">
        {#each Array(8) as _, i (i)}<Skeleton class="h-10" />{/each}
      </div>{/snippet}
    {#snippet children(orders)}
      {#if orders.length === 0}
        <Empty title={m.po_none()} />
      {:else}
        <div class="scroll-thin overflow-x-auto">
          <table class="table" data-po-list>
            <thead>
              <tr>
                <th>{m.col_number()}</th>
                <th>{m.supplier()}</th>
                <th>{m.warehouse()}</th>
                <th>{m.col_status()}</th>
                <th class="max-md:hidden">{m.col_expected()}</th>
                <th class="text-end max-sm:hidden">{m.col_received()}</th>
                <th class="text-end">{m.col_with_vat()}</th>
              </tr>
            </thead>
            <tbody>
              {#each orders as po (po.id)}
                <tr>
                  <td>
                    <a class="num link" href={href(`/purchase-orders/${po.id}`)}>{po.number}</a>
                    {#if po.source === 'replenishment'}<Badge class="ms-1.5" tone="primary">
                        {m.po_suggested()}
                      </Badge>{/if}
                  </td>
                  <td class="max-w-64 truncate">{catalog.supplierName(po.supplierId, po.supplierName)}</td>
                  <td>{po.warehouseCode}</td>
                  <td><StatusBadge kind="po" status={po.status} /></td>
                  <td class="num text-muted-foreground max-md:hidden">
                    {po.expectedOn ? day(po.expectedOn, l) : '—'}
                  </td>
                  <td class="num text-end max-sm:hidden">
                    <bdi dir="ltr">{number(po.qtyReceived, l)} / {number(po.qtyOrdered, l)}</bdi>
                  </td>
                  <td class="num text-end">{money(po.totalFils, l)}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        <Pager
          offset={data.query.offset}
          limit={data.query.limit}
          count={orders.length}
          total={orders[0]?.total}
          to={(offset) => withQuery(page.url, { offset: offset || undefined })}
        />
      {/if}
    {/snippet}
  </Await>
</div>
