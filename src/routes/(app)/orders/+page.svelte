<script lang="ts">
  import { page } from '$app/state'
  import Smartphone from '@lucide/svelte/icons/smartphone'
  import PageHeader from '$lib/components/PageHeader.svelte'
  import Pager from '$lib/components/Pager.svelte'
  import StatusBadge from '$lib/components/StatusBadge.svelte'
  import SearchBox from '$lib/components/SearchBox.svelte'
  import Tabs from '$lib/components/Tabs.svelte'
  import Await from '$lib/components/ui/Await.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Empty from '$lib/components/ui/Empty.svelte'
  import Skeleton from '$lib/components/ui/Skeleton.svelte'
  import { catalog } from '$lib/catalog.svelte'
  import { day, money, number } from '$lib/format'
  import { href, locale, nameOf } from '$lib/i18n'
  import { m } from '$lib/paraglide/messages'
  import { session } from '$lib/session.svelte'
  import { withQuery } from '$lib/utils'

  let { data } = $props()
  const l = locale()

  const views = [
    { value: 'open' as const, label: m.so_view_open() },
    { value: 'confirmed' as const, label: m.so_confirmed() },
    { value: 'picking' as const, label: m.so_picking() },
    { value: 'picked' as const, label: m.so_picked() },
    { value: 'packed' as const, label: m.so_packed() },
    { value: 'shipped' as const, label: m.so_shipped() },
    { value: 'cancelled' as const, label: m.status_cancelled() },
  ]

  const customer = (id: number, name: string) => {
    const found = catalog.customers.find((c) => c.id === id)
    return found ? nameOf(found) : name
  }
</script>

<PageHeader title={m.nav_orders()} description={m.orders_hint()}>
  {#snippet actions()}
    {#if session.can('admin', 'manager', 'staff')}
      <Button variant="secondary" href={href('/m/pick')}><Smartphone />{m.pick_on_phone()}</Button>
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
  <SearchBox class="w-full sm:w-72" label={m.orders_search()} data-orders-search />
</div>

<div class="overflow-hidden rounded-xl border bg-card shadow-soft">
  <Await promise={data.orders}>
    {#snippet loading()}<div class="space-y-2 p-4">
        {#each Array(8) as _, i (i)}<Skeleton class="h-10" />{/each}
      </div>{/snippet}
    {#snippet children(orders)}
      {#if orders.length === 0}
        {#if data.query.q}
          <Empty title={m.no_rows()} text={m.orders_none_hint()} />
        {:else}
          <Empty tone="done" title={m.orders_none()} />
        {/if}
      {:else}
        <div class="scroll-thin overflow-x-auto">
          <table class="table" data-orders>
            <thead>
              <tr>
                <th>{m.col_number()}</th>
                <th>{m.customer()}</th>
                <th>{m.warehouse()}</th>
                <th>{m.col_status()}</th>
                <th class="max-md:hidden">{m.col_requested()}</th>
                <th class="text-end max-sm:hidden">{m.col_progress()}</th>
                <th class="text-end">{m.col_with_vat()}</th>
              </tr>
            </thead>
            <tbody>
              {#each orders as so (so.id)}
                <tr>
                  <td class="whitespace-nowrap">
                    <a class="num link" href={href(`/orders/${so.id}`)}>{so.number}</a>
                  </td>
                  <td class="max-w-64 truncate">{customer(so.customerId, so.customerName)}</td>
                  <td>{so.warehouseCode}</td>
                  <td><StatusBadge kind="so" status={so.status} /></td>
                  <td class="num text-muted-foreground max-md:hidden">{day(so.requestedOn, l)}</td>
                  <td class="num text-end max-sm:hidden">
                    {const done = $derived(so.status === 'shipped' ? so.qtyShipped : so.qtyPicked)}
                    <bdi dir="ltr">{number(done, l)} / {number(so.qty, l)}</bdi>
                    <span
                      class="ms-auto mt-1 block h-1 w-24 overflow-hidden rounded-full bg-muted"
                      aria-hidden="true"
                    >
                      <span
                        class="block h-full rounded-full {done >= so.qty ? 'bg-success' : 'bg-accent'}"
                        style:width="{Math.min(1, done / Math.max(1, so.qty)) * 100}%"
                      ></span>
                    </span>
                  </td>
                  <td class="num text-end whitespace-nowrap">{money(so.totalFils, l)}</td>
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
