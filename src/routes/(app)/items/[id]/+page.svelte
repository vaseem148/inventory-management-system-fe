<script lang="ts">
  import { page } from '$app/state'
  import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right'
  import Check from '@lucide/svelte/icons/check'
  import ChevronLeft from '@lucide/svelte/icons/chevron-left'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import FileText from '@lucide/svelte/icons/file-text'
  import Lock from '@lucide/svelte/icons/lock'
  import LockOpen from '@lucide/svelte/icons/lock-open'
  import Star from '@lucide/svelte/icons/star'
  import PageHeader from '$lib/components/PageHeader.svelte'
  import Stat from '$lib/components/Stat.svelte'
  import StatusBadge from '$lib/components/StatusBadge.svelte'
  import Tabs from '$lib/components/Tabs.svelte'
  import ForecastChart, { type ForecastPoint } from '$lib/components/charts/ForecastChart.svelte'
  import Await from '$lib/components/ui/Await.svelte'
  import Badge from '$lib/components/ui/Badge.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Card from '$lib/components/ui/Card.svelte'
  import Empty from '$lib/components/ui/Empty.svelte'
  import Skeleton from '$lib/components/ui/Skeleton.svelte'
  import MoveStock from './MoveStock.svelte'
  import LotStatus from './LotStatus.svelte'
  import { daysUntil, day, money, number, percent, uplift, when } from '$lib/format'
  import { href, joined, locale, nameOf } from '$lib/i18n'
  import { catalog } from '$lib/catalog.svelte'
  import {
    demandClass,
    modelLabel,
    moveReason,
    placeKind,
    storageLabel,
    unitLabel,
    unitsLabel,
    zoneLabel,
  } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'
  import { session } from '$lib/session.svelte'
  import { withQuery } from '$lib/utils'
  import type { Schemas } from '$lib/api/client'

  let { data } = $props()
  const l = locale()

  interface Candidate {
    model: string
    mae: number
    mase: number | null
    wape: number | null
  }

  let chosen = $state<number | null>(null)
  let moving = $state(false)
  let lot = $state<{ id: number; code: string; status: string } | null>(null)

  const forecastOf = (item: Schemas['ItemDetail']) =>
    item.forecasts.find((f) => f.warehouseId === chosen) ?? item.forecasts[0]

  /** Where the units are that are on hand and cannot be promised to a customer. */
  const notFree = (row: { reserved: number; held: number; onDispatch: number }) =>
    joined([
      row.reserved > 0 && m.reserved_n({ qty: number(row.reserved, l) }),
      row.held > 0 && m.held_n({ qty: number(row.held, l) }),
      row.onDispatch > 0 && m.dispatch_n({ qty: number(row.onDispatch, l) }),
    ])

  const virtual = (kind: string, code: string) =>
    kind === 'bin' || kind === 'dock' ? code : placeKind(kind, code)
</script>

<Await promise={data.item} of={data.id}>
  {#snippet loading()}
    <Skeleton class="mb-6 h-16 w-2/3" />
    <div class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5 max-xl:[&>:last-child]:col-span-2">
      {#each Array(5) as _, i (i)}<Skeleton class="h-24 rounded-xl" />{/each}
    </div>
    <Skeleton class="mt-4 h-96 rounded-xl" />
  {/snippet}
  {#snippet children(item)}
    {const forecast = $derived(forecastOf(item))}
    {const onOrder = $derived(item.warehouses.reduce((sum, w) => sum + w.onOrder, 0))}
    {const preferred = $derived(item.suppliers.find((s) => s.preferred) ?? item.suppliers[0])}
    {const candidates = $derived(forecast ? (forecast.candidates as Candidate[]) : [])}
    <PageHeader title={nameOf(item)}>
      {#snippet eyebrow()}
        <a href={href('/items')} class="link">{m.nav_items()}</a>
        <span aria-hidden="true">/</span>
        <span class="num">{item.sku}</span>
        <span class="inline-flex items-center gap-1.5">
          <span class="size-2 rounded-full" style:background={item.categoryColor} aria-hidden="true"></span>
          {l === 'ar' ? item.categoryAr : item.category}
        </span>
        {#if item.gtin}<span class="num">GTIN {item.gtin}</span>{/if}
      {/snippet}
      {#snippet actions()}
        {#if session.can('admin', 'manager', 'staff')}
          <Button variant="secondary" onclick={() => (moving = true)} data-move-stock>
            <ArrowLeftRight />{m.move_stock()}
          </Button>
        {/if}
        {#if session.can('admin', 'manager') && preferred}
          <Button href={href(`/purchase-orders/new?supplier=${preferred.supplierId}&item=${item.id}`)}>
            <FileText />{m.order_more()}
          </Button>
        {/if}
      {/snippet}
    </PageHeader>

    <div class="mb-4 flex flex-wrap gap-2">
      {#if item.abc}<Badge tone="primary">{m.class_pair({ abc: item.abc, xyz: item.xyz ?? '–' })}</Badge>{/if}
      <Badge>{storageLabel(item.storage)}</Badge>
      <Badge>{m.uom_is({ uom: unitLabel(item.uom) })}</Badge>
      {#if item.trackLots}<Badge tone="info">{m.tracks_lots()}</Badge>{/if}
      {#if item.trackExpiry}<Badge tone="info">
          {item.shelfLifeDays
            ? m.tracks_expiry({ days: item.shelfLifeDays, n: number(item.shelfLifeDays, l) })
            : m.tracks_expiry_only()}
        </Badge>{/if}
      {#if item.trackSerials}<Badge tone="info">{m.tracks_serials()}</Badge>{/if}
      {#if !item.active}<Badge tone="danger">{m.inactive()}</Badge>{/if}
    </div>

    <div
      class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5 max-xl:[&>:last-child]:col-span-2"
      data-item-stats
    >
      <Stat label={m.col_on_hand()} value={number(item.onHand, l)} hint={unitsLabel(item.uom, item.onHand)} />
      <Stat
        label={m.col_available()}
        value={number(item.available, l)}
        hint={notFree(item) || (item.onHand ? m.all_free() : m.no_stock())}
      />
      <Stat label={m.on_order()} value={number(onOrder, l)} hint={m.from_suppliers()} />
      <Stat label={m.in_transit()} value={number(item.inTransit, l)} hint={m.between_warehouses()} />
      <Stat
        label={m.stock_value()}
        value={money(item.valueFils, l)}
        hint={m.cost_each({ cost: money(item.standardCostFils, l) })}
      />
    </div>

    <div class="mt-4 grid gap-4 xl:grid-cols-3">
      <Card
        class="xl:col-span-2"
        fill
        title={m.fc_title()}
        description={forecast
          ? m.fc_hint({ warehouse: catalog.warehouseName(forecast.warehouseId, forecast.warehouseName) })
          : undefined}
      >
        {#snippet actions()}
          {#if item.forecasts.length > 1}
            <Tabs
              label={m.warehouse()}
              options={item.forecasts.map((f) => ({ value: String(f.warehouseId), label: f.warehouseCode }))}
              value={String(forecast?.warehouseId ?? '')}
              onchange={(v) => (chosen = Number(v))}
            />
          {/if}
        {/snippet}
        {#if forecast}
          <ForecastChart points={forecast.points as ForecastPoint[]} title={m.fc_title()} />
        {:else}
          <Empty title={m.fc_none()} text={m.fc_none_hint()} />
        {/if}
      </Card>

      <Card
        title={m.fc_model()}
        description={forecast
          ? forecast.holdoutDays
            ? m.fc_model_hint({ days: forecast.holdoutDays, n: number(forecast.holdoutDays, l) })
            : m.fc_short_history()
          : undefined}
      >
        {#if forecast}
          <div class="flex items-baseline justify-between gap-3">
            <p class="text-lg font-semibold" data-model>{modelLabel(forecast.model)}</p>
            <Badge tone="info">{demandClass(forecast.demandClass)}</Badge>
          </div>
          <dl class="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div class="rounded-lg bg-muted/60 p-3">
              <dt class="text-[13px] text-muted-foreground">WAPE</dt>
              <dd class="num text-xl font-semibold">
                {percent(forecast.wape, l, 0)}
              </dd>
              {#if forecast.naiveWape !== null}<dd class="text-[13px] text-muted-foreground">
                  {m.naive_error({ percent: percent(forecast.naiveWape, l, 0) })}
                </dd>{/if}
            </div>
            <div class="rounded-lg bg-muted/60 p-3">
              <dt class="text-[13px] text-muted-foreground">MASE</dt>
              <dd class="num text-xl font-semibold">
                {number(forecast.mase, l, 2)}
              </dd>
              {#if forecast.mase !== null}<dd class="text-[13px] text-muted-foreground">
                  {m.mase_short()}
                </dd>{/if}
            </div>
          </dl>
          <dl class="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt class="text-muted-foreground">{m.mean_daily()}</dt>
            <dd class="num text-end">{number(forecast.meanDaily, l, 1)}</dd>
            <dt class="text-muted-foreground">{m.service_level()}</dt>
            <dd class="num text-end">{percent(forecast.serviceLevel, l, 0)}</dd>
            <dt class="text-muted-foreground">{m.lead_time()}</dt>
            <dd class="num text-end">
              {m.days_n({ days: Math.round(forecast.leadTimeDays), n: number(forecast.leadTimeDays, l) })}
            </dd>
            <dt class="text-muted-foreground">{m.safety_stock()}</dt>
            <dd class="num text-end">{number(forecast.safetyStock, l)}</dd>
            <dt class="text-muted-foreground">{m.reorder_point()}</dt>
            <dd class="num text-end">{number(forecast.reorderPoint, l)}</dd>
            <dt class="text-muted-foreground">{m.eoq()}</dt>
            <dd class="num text-end">{forecast.eoq ? number(forecast.eoq, l) : '—'}</dd>
            {#if forecast.sellable !== null}
              <dt class="text-muted-foreground">{m.sellable()}</dt>
              <dd class="num text-end">{number(forecast.sellable, l)}</dd>
            {/if}
            {#if forecast.eventUplift !== null}
              <dt class="text-muted-foreground">{m.event_uplift()}</dt>
              <dd class="num text-end">{uplift(forecast.eventUplift, l)}</dd>
            {/if}
          </dl>
          {#if candidates.length}
            <h3 class="mt-5 mb-2 text-[13px] font-medium text-muted-foreground">{m.fc_candidates()}</h3>
            <table class="table inset">
              <thead>
                <tr><th>{m.fc_model()}</th><th class="text-end">WAPE</th><th class="text-end">MASE</th></tr>
              </thead>
              <tbody>
                {#each candidates as c (c.model)}
                  <tr class={c.model === forecast.model ? 'bg-primary-soft/50' : ''}>
                    <td class="flex items-center gap-1.5">
                      {#if c.model === forecast.model}<Check
                          class="size-4 text-primary"
                          aria-label={m.fc_chosen()}
                        />{/if}
                      {modelLabel(c.model)}
                    </td>
                    <td class="num text-end">{percent(c.wape, l, 0)}</td>
                    <td class="num text-end">{number(c.mase, l, 2)}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          {/if}
        {:else}
          <p class="text-sm text-muted-foreground">{m.fc_none_hint()}</p>
        {/if}
      </Card>
    </div>

    <Card class="mt-4" title={m.by_warehouse()} padded={false}>
      <div class="scroll-thin overflow-x-auto">
        <table class="table">
          <thead>
            <tr>
              <th>{m.warehouse()}</th>
              <th class="text-end">{m.col_on_hand()}</th>
              <th class="text-end">{m.col_available()}</th>
              <th class="text-end">{m.on_order()}</th>
              <th class="text-end">{m.reorder_point()}</th>
              <th class="text-end">{m.safety_stock()}</th>
              <th class="text-end">{m.eoq()}</th>
              <th class="text-end">{m.col_cover()}</th>
              <th class="text-end">{m.col_value()}</th>
            </tr>
          </thead>
          <tbody>
            {#each item.warehouses as w (w.warehouseId)}
              {const source = $derived(catalog.warehouse(catalog.warehouse(w.warehouseId)?.suppliedBy))}
              <!-- As in the plan: what is on order and on the road counts for the reorder point. -->
              {const low = $derived(
                !!w.reorderPoint && w.available + w.onOrder + w.inTransit <= w.reorderPoint,
              )}
              <tr>
                <td>
                  <span class="font-medium">{w.code}</span>
                  <span class="text-muted-foreground max-md:hidden">
                    {catalog.warehouseName(w.warehouseId, w.name)}
                  </span>
                  {#if source}<span class="block text-[13px] text-muted-foreground">
                      {m.filled_from({ warehouse: source.code })}
                    </span>{/if}
                </td>
                <td class="num text-end">{number(w.onHand, l)}</td>
                <td class="num text-end">
                  <span class={low ? 'font-semibold text-danger' : ''}>{number(w.available, l)}</span>
                  {#if notFree(w)}<span class="block text-[13px] text-muted-foreground">
                      {notFree(w)}
                    </span>{/if}
                </td>
                <td class="num text-end">
                  {number(w.onOrder, l)}
                  {#if w.inTransit}<span class="block text-[13px] whitespace-nowrap text-muted-foreground">
                      {m.coming_n({ qty: number(w.inTransit, l) })}
                    </span>{/if}
                </td>
                <td class="num text-end">{w.reorderPoint === null ? '—' : number(w.reorderPoint, l)}</td>
                <td class="num text-end">{w.safetyStock === null ? '—' : number(w.safetyStock, l)}</td>
                <td class="num text-end">{w.eoq ? number(w.eoq, l) : '—'}</td>
                <td class="num text-end">
                  {w.daysOfCover === null
                    ? '—'
                    : m.days_n({ days: Math.round(w.daysOfCover), n: number(w.daysOfCover, l) })}
                </td>
                <td class="num text-end">{money(w.valueFils, l)}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </Card>

    <Card class="mt-4" title={m.where_it_is()} description={m.where_it_is_hint()} padded={false}>
      {#if item.stock.length === 0}
        <Empty title={m.no_stock()} />
      {:else}
        <div class="scroll-thin overflow-x-auto">
          <table class="table" data-stock>
            <thead>
              <tr>
                <th>{m.col_location()}</th>
                <th class="max-md:hidden">{m.zone()}</th>
                <th>{m.col_lot()}</th>
                <th>{m.col_expiry()}</th>
                <th>{m.col_status()}</th>
                <th class="text-end">{m.col_on_hand()}</th>
                <th class="text-end">{m.reserved()}</th>
                <th><span class="sr-only">{m.actions()}</span></th>
              </tr>
            </thead>
            <tbody>
              {#each item.stock as s (`${s.locationId}-${s.lotId}`)}
                {const left = $derived(s.expiresOn ? daysUntil(s.expiresOn) : null)}
                <tr>
                  <td>
                    {#if s.warehouseId}
                      <a class="num link" href={href(`/map?warehouse=${s.warehouseId}&bin=${s.locationId}`)}>
                        {s.locationCode}
                      </a>
                    {:else}
                      {virtual(s.locationKind, s.locationCode)}
                    {/if}
                  </td>
                  <td class="text-muted-foreground max-md:hidden">
                    {s.zoneName ? zoneLabel(s.zoneName) : '—'}
                  </td>
                  <td class="num">{s.lotCode ?? '—'}</td>
                  <td>
                    {#if s.expiresOn && left !== null}
                      <span
                        class={left < 0
                          ? 'text-danger'
                          : left <= 30
                            ? 'text-accent-foreground dark:text-warning'
                            : ''}
                      >
                        {day(s.expiresOn, l)}
                      </span>
                    {:else}—{/if}
                  </td>
                  <td>
                    {#if s.lotStatus}<StatusBadge kind="lot" status={s.lotStatus} />{/if}
                  </td>
                  <td class="num text-end">{number(s.onHand, l)}</td>
                  <td class="num text-end text-muted-foreground">{number(s.reserved, l)}</td>
                  <td class="text-end">
                    {#if s.lotId && s.lotCode && session.can('admin', 'manager')}
                      <Button
                        size="sm"
                        variant="ghost"
                        onclick={() =>
                          (lot = { id: s.lotId!, code: s.lotCode!, status: s.lotStatus ?? 'available' })}
                      >
                        {#if s.lotStatus === 'available'}<Lock />{m.hold_lot()}{:else}<LockOpen
                          />{m.change_lot()}{/if}
                      </Button>
                    {/if}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    </Card>

    <Card class="mt-4" title={m.ledger()} description={m.ledger_hint()} padded={false}>
      <Await promise={data.ledger} of={`${data.id}-${data.before ?? 0}`}>
        {#snippet loading()}<div class="space-y-2 p-4">
            {#each Array(5) as _, i (i)}<Skeleton class="h-9" />{/each}
          </div>{/snippet}
        {#snippet children(rows)}
          {#if rows.length === 0}
            <Empty title={m.ledger_none()} />
          {:else}
            <div class="scroll-thin overflow-x-auto">
              <table class="table" data-ledger>
                <thead>
                  <tr>
                    <th>{m.col_when()}</th>
                    <th>{m.col_what()}</th>
                    <th class="text-end">{m.col_qty()}</th>
                    <th>{m.col_from_to()}</th>
                    <th class="max-md:hidden">{m.col_lot()}</th>
                    <th class="max-lg:hidden">{m.col_by()}</th>
                    <th class="text-end max-sm:hidden">{m.col_value()}</th>
                  </tr>
                </thead>
                <tbody>
                  {#each rows.slice(0, 20) as row (row.id)}
                    <tr>
                      <td class="num whitespace-nowrap text-muted-foreground">{when(row.occurredAt, l)}</td>
                      <td>
                        {moveReason(row.reason)}{#if row.simulated}<span class="sr-only">
                            , {m.simulated()}
                          </span>{/if}
                      </td>
                      <td class="num text-end font-medium">{number(row.qty, l)}</td>
                      <td class="num whitespace-nowrap">
                        {virtual(row.fromKind, row.fromCode)}
                        <span class="text-muted-foreground" aria-hidden="true">{l === 'ar' ? '←' : '→'}</span>
                        <span class="sr-only">{m.to()}</span>
                        {virtual(row.toKind, row.toCode)}
                      </td>
                      <td class="num text-muted-foreground max-md:hidden">{row.lotCode ?? '—'}</td>
                      <td class="text-muted-foreground max-lg:hidden">
                        {row.userName ?? m.the_simulation()}
                      </td>
                      <td class="num text-end max-sm:hidden">{money(row.valueFils, l)}</td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
            <nav class="flex items-center justify-end gap-2 border-t px-4 py-3" aria-label={m.pages()}>
              <Button
                variant="secondary"
                size="sm"
                href={data.before ? withQuery(page.url, { before: undefined }) : undefined}
                disabled={!data.before}
                aria-disabled={!data.before}
                data-sveltekit-noscroll
              >
                <ChevronLeft class="rtl:rotate-180" />{m.newest()}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                href={rows.length > 20 ? withQuery(page.url, { before: rows[19].id }) : undefined}
                disabled={rows.length <= 20}
                aria-disabled={rows.length <= 20}
                data-sveltekit-noscroll
              >
                {m.older()}<ChevronRight class="rtl:rotate-180" />
              </Button>
            </nav>
          {/if}
        {/snippet}
      </Await>
    </Card>

    <div class="mt-4 grid gap-4 lg:grid-cols-2">
      <Card title={m.suppliers()} padded={false}>
        {#if item.suppliers.length === 0}
          <Empty title={m.suppliers_none()} />
        {:else}
          <div class="scroll-thin overflow-x-auto">
            <table class="table">
              <thead>
                <tr>
                  <th>{m.supplier()}</th>
                  <th class="text-end">{m.price()}</th>
                  <th class="text-end">{m.lead_time()}</th>
                  <th class="text-end">{m.moq()}</th>
                  <th class="text-end">{m.pack()}</th>
                </tr>
              </thead>
              <tbody>
                {#each item.suppliers as s (s.supplierId)}
                  <tr>
                    <td>
                      <span class="flex items-center gap-1.5 font-medium">
                        {#if s.preferred}<Star
                            class="size-4 fill-accent text-accent"
                            aria-label={m.preferred()}
                          />{/if}
                        {catalog.supplierName(s.supplierId, s.name)}
                      </span>
                      <span class="num block text-[13px] text-muted-foreground">
                        {s.code} · {s.supplierSku}
                      </span>
                    </td>
                    <td class="num text-end whitespace-nowrap">{money(s.priceFils, l)}</td>
                    <td class="num text-end whitespace-nowrap">
                      {m.days_sd({
                        days: s.leadTimeDays,
                        n: number(s.leadTimeDays, l),
                        sd: number(s.leadTimeSdDays, l, 1),
                      })}
                    </td>
                    <td class="num text-end">{number(s.moq, l)}</td>
                    <td class="num text-end">{number(s.packSize, l)}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {/if}
      </Card>
      <Card title={m.packs()} description={m.packs_hint()} padded={false}>
        <div class="scroll-thin overflow-x-auto">
          <table class="table">
            <thead>
              <tr><th>{m.pack()}</th><th class="text-end">{m.units_per_pack()}</th><th>{m.barcode()}</th></tr>
            </thead>
            <tbody>
              <tr>
                <td>{m.single_unit({ uom: unitLabel(item.uom) })}</td>
                <td class="num text-end">1</td>
                <td class="num">{item.gtin ?? '—'}</td>
              </tr>
              {#each item.packs as p (p.id)}
                <tr>
                  <td>{unitLabel(p.name)}</td>
                  <td class="num text-end">{number(p.qty, l)}</td>
                  <td class="num">{p.gtin ?? '—'}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        {#if item.trackSerials}
          <!-- The API sends up to 500 numbers of the item, those in stock first. -->
          {const here = $derived(
            item.serials.filter((s) => ['bin', 'dock', 'transit'].includes(s.locationKind)).slice(0, 40),
          )}
          {const inStock = $derived(item.onHand + item.inTransit)}
          <div class="border-t px-5 py-4" data-serials>
            <h3 class="text-[13px] font-medium text-muted-foreground">
              {m.serials_in_stock({ count: number(inStock, l) })}
            </h3>
            {#if here.length}
              <ul class="mt-2 flex flex-wrap gap-1.5">
                {#each here as s (s.id)}<li><Badge class="num">{s.serial}</Badge></li>{/each}
              </ul>
            {/if}
            {#if here.length < inStock}
              <p class="mt-2 text-[13px] text-muted-foreground">
                {m.serials_shown({ shown: number(here.length, l) })}
              </p>
            {/if}
          </div>
        {/if}
      </Card>
    </div>

    <MoveStock bind:open={moving} {item} />
    {#if lot}<LotStatus bind:lot {item} />{/if}
  {/snippet}
</Await>
