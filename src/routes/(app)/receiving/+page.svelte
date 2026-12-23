<script lang="ts">
  import PackageCheck from '@lucide/svelte/icons/package-check'
  import Smartphone from '@lucide/svelte/icons/smartphone'
  import PageHeader from '$lib/components/PageHeader.svelte'
  import StatusBadge from '$lib/components/StatusBadge.svelte'
  import Await from '$lib/components/ui/Await.svelte'
  import Badge from '$lib/components/ui/Badge.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Empty from '$lib/components/ui/Empty.svelte'
  import Skeleton from '$lib/components/ui/Skeleton.svelte'
  import { catalog } from '$lib/catalog.svelte'
  import { daysUntil, day, money, number } from '$lib/format'
  import { href, locale } from '$lib/i18n'
  import { m } from '$lib/paraglide/messages'
  import { session } from '$lib/session.svelte'

  let { data } = $props()
  const l = locale()
</script>

<PageHeader title={m.nav_receiving()} description={m.receiving_hint()}>
  {#snippet actions()}
    {#if session.can('admin', 'manager', 'staff')}
      <Button variant="secondary" href={href('/m/receive')}><Smartphone />{m.receive_on_phone()}</Button>
    {/if}
  {/snippet}
</PageHeader>

<Await promise={data.orders}>
  {#snippet loading()}
    <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {#each Array(6) as _, i (i)}<Skeleton class="h-40 rounded-xl" />{/each}
    </div>
  {/snippet}
  {#snippet children(orders)}
    {const sorted = $derived(
      [...orders].sort((a, b) => (a.expectedOn ?? '9').localeCompare(b.expectedOn ?? '9')),
    )}
    {#if sorted.length === 0}
      <div class="rounded-xl border bg-card">
        <Empty tone="done" title={m.receiving_none()} text={m.receiving_none_hint()} />
      </div>
    {:else}
      <ul class="grid gap-3 md:grid-cols-2 xl:grid-cols-3" data-open-pos>
        {#each sorted as po (po.id)}
          {const late = $derived(po.expectedOn ? daysUntil(po.expectedOn) : null)}
          {const share = $derived(po.qtyOrdered ? po.qtyReceived / po.qtyOrdered : 0)}
          <li class="flex flex-col rounded-xl border bg-card p-4 shadow-soft">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <a href={href(`/purchase-orders/${po.id}`)} class="num link text-base">{po.number}</a>
                <p class="truncate text-sm text-muted-foreground">
                  {catalog.supplierName(po.supplierId, po.supplierName)}
                </p>
              </div>
              <StatusBadge kind="po" status={po.status} />
            </div>
            <dl class="mt-3 grid grid-cols-3 gap-2 text-sm">
              <div>
                <dt class="text-[13px] text-muted-foreground">{m.warehouse()}</dt>
                <dd class="font-medium">{po.warehouseCode}</dd>
              </div>
              <div>
                <dt class="text-[13px] text-muted-foreground">{m.col_lines()}</dt>
                <dd class="num font-medium">{number(po.lines, l)}</dd>
              </div>
              <div>
                <dt class="text-[13px] text-muted-foreground">{m.col_with_vat()}</dt>
                <dd class="num font-medium">{money(po.totalFils, l, { compact: true })}</dd>
              </div>
            </dl>
            <div class="mt-3">
              <div class="flex justify-between text-[13px] text-muted-foreground">
                <span>
                  {m.received_of({ received: number(po.qtyReceived, l), ordered: number(po.qtyOrdered, l) })}
                </span>
                {#if po.expectedOn && late !== null}
                  {#if late < 0}<Badge tone="danger">
                      {m.late_days({ days: -late, n: number(-late, l) })}
                    </Badge>
                  {:else}<span>{m.expected_on({ date: day(po.expectedOn, l) })}</span>{/if}
                {/if}
              </div>
              <div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                <div class="h-full rounded-full bg-primary" style:width="{Math.round(share * 100)}%"></div>
              </div>
            </div>
            {#if session.can('admin', 'manager', 'staff')}
              <Button
                class="mt-4 self-start"
                size="sm"
                href={href(`/receiving/${po.id}`)}
                data-receive={po.number}
              >
                <PackageCheck />{m.receive()}
              </Button>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
  {/snippet}
</Await>
