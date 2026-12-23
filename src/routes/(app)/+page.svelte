<script lang="ts">
  import Coins from '@lucide/svelte/icons/coins'
  import Gauge from '@lucide/svelte/icons/gauge'
  import Ship from '@lucide/svelte/icons/ship'
  import Truck from '@lucide/svelte/icons/truck'
  import ArrowRight from '@lucide/svelte/icons/arrow-right'
  import Hero from './Hero.svelte'
  import Stat from '$lib/components/Stat.svelte'
  import Card from '$lib/components/ui/Card.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Badge from '$lib/components/ui/Badge.svelte'
  import Skeleton from '$lib/components/ui/Skeleton.svelte'
  import Await from '$lib/components/ui/Await.svelte'
  import Empty from '$lib/components/ui/Empty.svelte'
  import ActivityList from '$lib/components/ActivityList.svelte'
  import Bars from '$lib/components/charts/Bars.svelte'
  import Sparkline from '$lib/components/charts/Sparkline.svelte'
  import { catalog } from '$lib/catalog.svelte'
  import { day, fullWeeks, money, number, percent, signed, uplift, when } from '$lib/format'
  import { href, locale, nameOf } from '$lib/i18n'
  import { demandClass, modelLabel, warehouseKind } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'
  import { prefs } from '$lib/prefs.svelte'
  import type { Schemas } from '$lib/api/client'

  let { data } = $props()
  const l = locale()

  /** With one warehouse chosen, the cards that are about the whole company say so. */
  const wide = $derived(prefs.warehouse ? m.company_wide() : undefined)

  let latest = $state.raw<Schemas['Dashboard']>()
  let failed = $state(false)
  $effect(() => {
    const asked = data.dashboard
    asked.then(
      (d) => {
        if (asked !== data.dashboard) return
        latest = d
        failed = false
      },
      () => {
        if (asked === data.dashboard) failed = true
      },
    )
  })

  /** What is open, each with the list it leads to. */
  const openWork = (open: Schemas['Dashboard']['documents']) => [
    {
      label: m.doc_open_pos(),
      count: open.openPos,
      sub: money(open.onOrderFils, l, { compact: true }),
      to: '/purchase-orders',
    },
    { label: m.doc_draft_pos(), count: open.draftPos, to: '/purchase-orders?status=draft' },
    { label: m.doc_open_orders(), count: open.openOrders, to: '/orders' },
    { label: m.doc_open_picks(), count: open.openPicks, to: '/orders' },
    { label: m.doc_in_transit(), count: open.inTransit, to: '/transfers' },
    { label: m.doc_awaiting_approval(), count: open.awaitingApproval, to: '/counts', urgent: true },
    { label: m.doc_lots_on_hold(), count: open.lotsOnHold, to: '/reports/expiry', urgent: true },
  ]
</script>

<div class="mb-4"><Hero dashboard={latest} {failed} /></div>

<Await promise={data.dashboard}>
  {#snippet loading()}
    <div class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {#each [1, 2, 3, 4] as i (i)}<Skeleton class="h-[152px] rounded-xl" />{/each}
    </div>
    <div class="mt-4 grid gap-4 xl:grid-cols-3">
      <Skeleton class="h-80 rounded-xl xl:col-span-2" /><Skeleton class="h-80 rounded-xl" />
    </div>
  {/snippet}
  {#snippet children(d)}
    {const change = $derived((d.fillRate ?? 0) - (d.fillRatePrevious ?? d.fillRate ?? 0))}
    {const weeks = $derived(fullWeeks(d.weekly))}
    {const shipped = $derived(weeks.at(-1)?.shippedFils ?? 0)}
    {const before = $derived(weeks.at(-2)?.shippedFils ?? 0)}
    <div class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4" data-kpis>
      <Stat
        label={m.kpi_stock_value()}
        value={money(d.stockValueFils, l, { compact: true })}
        hint={m.kpi_units({ units: d.units, n: number(d.units, l) })}
        href={href('/reports/valuation')}
      >
        {#snippet icon()}<Coins />{/snippet}
        {#if !prefs.warehouse}
          <span class="flex h-1.5 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
            {#each d.warehouses.filter((w) => w.valueFils > 0) as w, i (w.warehouseId)}
              <span class="h-full" style:background="var(--chart-{(i % 5) + 1})" style:flex-grow={w.valueFils}
              ></span>
            {/each}
          </span>
        {/if}
      </Stat>
      <Stat
        label={m.kpi_fill_rate()}
        value={percent(d.fillRate, l)}
        hint={m.kpi_fill_change({ change: signed(change * 100, l, 1) })}
        tone={change >= -0.005 ? 'good' : 'warn'}
        tint="success"
      >
        {#snippet icon()}<Gauge />{/snippet}
        <span class="block h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <span class="block h-full rounded-full bg-success" style:width="{(d.fillRate ?? 0) * 100}%"></span>
        </span>
        <span class="mt-1.5 block text-[13px] text-muted-foreground">{m.kpi_fill_hint()}</span>
      </Stat>
      <Stat
        label={m.kpi_incoming()}
        value={money(d.documents.onOrderFils, l, { compact: true })}
        hint={m.kpi_incoming_hint({ orders: d.documents.openPos, n: number(d.documents.openPos, l) })}
        href={href('/purchase-orders')}
        tint="info"
      >
        {#snippet icon()}<Ship />{/snippet}
        <Sparkline
          values={weeks.slice(-12).map((w) => w.receivedFils)}
          label={m.spark_received()}
          class="text-info"
        />
      </Stat>
      <Stat
        label={m.kpi_shipped_week()}
        value={money(shipped, l, { compact: true })}
        hint={before ? m.kpi_shipped_change({ change: uplift(shipped / before, l) }) : m.kpi_shipped_cost()}
        tint="accent"
      >
        {#snippet icon()}<Truck />{/snippet}
        <Sparkline
          values={weeks.slice(-12).map((w) => w.shippedFils)}
          label={m.spark_weeks()}
          class="text-accent"
        />
      </Stat>
    </div>

    <div class="mt-4 grid gap-4 xl:grid-cols-3">
      <Card
        class="xl:col-span-2"
        fill
        title={m.dash_flows()}
        description={prefs.warehouse ? m.dash_flows_hint_one() : m.dash_flows_hint()}
      >
        <Bars
          title={m.dash_flows()}
          rows={weeks.map((w) => ({
            label: day(w.week, l, 'short'),
            receivedFils: w.receivedFils,
            shippedFils: w.shippedFils,
          }))}
          series={[
            { key: 'receivedFils', label: m.received(), color: 'var(--color-chart-1)' },
            { key: 'shippedFils', label: m.shipped(), color: 'var(--color-chart-2)' },
          ]}
          format={(v) => money(v, l)}
          tick={(v) => money(v, l, { compact: true })}
          every={4}
          caption={(row) => m.week_of({ date: row.label })}
        />
      </Card>
      <Card title={m.dash_documents()}>
        <ul class="divide-y text-sm">
          {#each openWork(d.documents) as row (row.label)}
            <li>
              <a href={href(row.to)} class="flex min-h-11 items-center gap-3 py-2 hover:text-primary">
                <span class="flex-1">{row.label}</span>
                {#if row.sub}<span class="num text-[13px] text-muted-foreground">{row.sub}</span>{/if}
                <span
                  class="num min-w-8 text-end font-semibold {row.urgent && row.count ? 'text-danger' : ''}"
                >
                  {number(row.count, l)}
                </span>
              </a>
            </li>
          {/each}
        </ul>
      </Card>
    </div>

    <div class="mt-4 grid gap-4 lg:grid-cols-2">
      <Card title={m.dash_below_rop()} description={m.dash_below_rop_hint()}>
        {#snippet actions()}<Button size="sm" variant="ghost" href={href('/replenishment')}>
            {m.see_all()}<ArrowRight class="rtl:rotate-180" />
          </Button>{/snippet}
        {#if d.belowReorder.length === 0}
          <Empty tone="done" title={m.dash_below_rop_none()} />
        {:else}
          <ul class="space-y-3">
            {#each d.belowReorder as row (`${row.itemId}-${row.warehouseId}`)}
              {const share = $derived(Math.min(1, row.available / Math.max(1, row.reorderPoint)))}
              <li>
                <a href={href(`/items/${row.itemId}`)} class="group block min-h-11 rounded-lg px-1 py-1">
                  <div
                    class="flex items-baseline justify-between gap-3 text-sm"
                    title={m.why_position({
                      available: number(row.available, l),
                      onOrder: number(row.onOrder, l),
                      inTransit: number(row.inTransit, l),
                    })}
                  >
                    <span class="truncate font-medium group-hover:text-primary">{nameOf(row)}</span>
                    <span class="num shrink-0 text-[13px] text-muted-foreground">
                      <bdi dir="ltr">{number(row.available, l)} / {number(row.reorderPoint, l)}</bdi> · {row.warehouseCode}
                    </span>
                  </div>
                  <div class="mt-1.5 h-2 overflow-hidden rounded-full bg-muted" role="presentation">
                    <div
                      class="h-full rounded-full {share < 0.35 ? 'bg-danger' : 'bg-accent'}"
                      style="width: {Math.max(3, share * 100)}%"
                    ></div>
                  </div>
                </a>
              </li>
            {/each}
          </ul>
        {/if}
      </Card>
      <Card title={m.dash_expiring()} description={m.dash_expiring_hint()}>
        {#snippet actions()}<Button size="sm" variant="ghost" href={href('/reports/expiry')}>
            {m.see_all()}<ArrowRight class="rtl:rotate-180" />
          </Button>{/snippet}
        {#if d.expiring.length === 0}
          <Empty tone="done" title={m.dash_expiring_none()} />
        {:else}
          <ul class="divide-y">
            {#each d.expiring as lot (`${lot.lotId}-${lot.warehouseId}`)}
              <li class="flex items-center gap-3 py-3 text-sm">
                <Badge
                  tone={lot.daysLeft < 0 ? 'danger' : lot.daysLeft <= 7 ? 'warning' : 'neutral'}
                  class="num w-20 justify-center"
                >
                  {lot.daysLeft < 0
                    ? m.expired_days({ days: -lot.daysLeft, n: number(-lot.daysLeft, l) })
                    : lot.daysLeft === 0
                      ? m.today_word()
                      : m.days_left({ days: lot.daysLeft, n: number(lot.daysLeft, l) })}
                </Badge>
                <a
                  href={href(`/items/${lot.itemId}`)}
                  class="min-w-0 flex-1 truncate hover:text-primary max-md:py-3"
                >
                  {nameOf(lot)}
                </a>
                <span class="num text-[13px] text-muted-foreground">
                  {number(lot.units, l)} · {lot.warehouseCode}
                </span>
              </li>
            {/each}
          </ul>
        {/if}
      </Card>
    </div>

    <div class="mt-4 grid gap-4 lg:grid-cols-3">
      <Card title={m.dash_warehouses()} description={wide}>
        <ul class="space-y-3">
          {#each d.warehouses as w (w.warehouseId)}
            {const full = $derived(catalog.warehouse(w.warehouseId))}
            <li class="rounded-lg border p-3">
              <div class="flex items-center justify-between gap-2">
                {#if full}
                  <a
                    href={href(`/map?warehouse=${w.warehouseId}`)}
                    class="font-medium hover:text-primary max-md:inline-flex max-md:min-h-11 max-md:items-center"
                  >
                    {nameOf(full)}
                  </a>
                  <Badge tone="primary">{w.code}</Badge>
                {:else}
                  <!-- The API adds stock on the road between warehouses as a row of its own, with id 0. -->
                  <span class="font-medium">{w.warehouseId === 0 ? m.place_transit() : w.name}</span>
                {/if}
              </div>
              <p class="num mt-1 text-[13px] text-muted-foreground">
                {full ? `${warehouseKind(full.kind)} · ` : ''}{m.wh_line({
                  units: m.units_count({ units: w.units, n: number(w.units, l) }),
                  skus: m.skus_count({ skus: w.skus, n: number(w.skus, l) }),
                })}
              </p>
              <p class="num mt-1 text-sm font-semibold">{money(w.valueFils, l)}</p>
            </li>
          {/each}
        </ul>
      </Card>
      <Card
        title={m.dash_forecast()}
        description={d.forecast
          ? [
              m.dash_forecast_hint({
                when: when(d.forecast.finishedAt, l),
                series: number(d.forecast.series, l),
              }),
              wide,
            ]
              .filter(Boolean)
              .join('. ')
          : undefined}
      >
        {#if d.forecast}
          {const s = $derived(d.forecast.summary as Schemas['Summary'])}
          <dl class="grid grid-cols-3 gap-3 text-center">
            <div class="rounded-lg bg-muted/60 p-3">
              <dt class="text-[13px] text-muted-foreground">WAPE</dt>
              <dd class="num text-lg font-semibold">{percent(s.wape, l, 0)}</dd>
            </div>
            <div class="rounded-lg bg-muted/60 p-3">
              <dt class="text-[13px] text-muted-foreground">MASE</dt>
              <dd class="num text-lg font-semibold">{number(s.medianMase, l, 2)}</dd>
            </div>
            <div class="rounded-lg bg-muted/60 p-3">
              <dt class="text-[13px] text-muted-foreground">{m.beat_naive()}</dt>
              <dd class="num text-lg font-semibold">{percent(s.beatNaive, l, 0)}</dd>
            </div>
          </dl>
          <ul class="mt-4 space-y-2 text-sm">
            {#each Object.entries(s.models).sort((a, b) => b[1] - a[1]) as [model, count] (model)}
              <li class="flex items-center gap-3">
                <span class="w-40 shrink-0 text-muted-foreground">{modelLabel(model)}</span>
                <span class="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <span
                    class="block h-full rounded-full bg-primary"
                    style="width: {(count / s.series) * 100}%"
                  ></span>
                </span>
                <span class="num w-10 text-end text-[13px]">{number(count, l)}</span>
              </li>
            {/each}
          </ul>
          <h3 class="mt-5 mb-2 text-[13px] font-medium text-muted-foreground">{m.demand_classes()}</h3>
          <ul class="flex flex-wrap gap-2">
            {#each Object.entries(s.classes).sort((a, b) => b[1] - a[1]) as [cls, count] (cls)}
              <li>
                <Badge>{demandClass(cls)} <span class="num font-semibold">{number(count, l)}</span></Badge>
              </li>
            {/each}
          </ul>
          <p class="mt-4 text-[13px] text-muted-foreground">
            {m.dash_forecast_note({ uplifts: s.uplifts, n: number(s.uplifts, l), to: day(s.historyTo, l) })}
          </p>
        {:else}
          <Empty title={m.dash_forecast_none()} />
        {/if}
      </Card>
      <Card title={m.dash_activity()}>
        {#snippet actions()}<Button size="sm" variant="ghost" href={href('/live')}>
            {m.see_all()}<ArrowRight class="rtl:rotate-180" />
          </Button>{/snippet}
        <ActivityList rows={d.activity.slice(0, 5)} compact />
      </Card>
    </div>

    <Card class="mt-4" title={m.dash_movers()} description={m.dash_movers_hint()}>
      <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {#each d.topMovers as item, i (item.itemId)}
          <a
            href={href(`/items/${item.itemId}`)}
            class="flex items-center gap-3 rounded-lg border p-3 hover:border-primary/40"
          >
            <span
              class="num inline-flex size-8 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent-foreground dark:text-accent"
            >
              {i + 1}
            </span>
            <span class="min-w-0 flex-1">
              <span class="block truncate text-sm font-medium">{nameOf(item)}</span>
              <span class="num block text-[13px] text-muted-foreground">
                {m.mover_line({
                  units: item.units,
                  n: number(item.units, l),
                  value: money(item.valueFils, l, { compact: true }),
                })}
              </span>
            </span>
          </a>
        {/each}
      </div>
    </Card>
  {/snippet}
</Await>
