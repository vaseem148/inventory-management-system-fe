<script lang="ts">
  import Printer from '@lucide/svelte/icons/printer'
  import PageHeader from '$lib/components/PageHeader.svelte'
  import Stat from '$lib/components/Stat.svelte'
  import Bars from '$lib/components/charts/Bars.svelte'
  import Await from '$lib/components/ui/Await.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Card from '$lib/components/ui/Card.svelte'
  import Skeleton from '$lib/components/ui/Skeleton.svelte'
  import { catalog } from '$lib/catalog.svelte'
  import { money, number, percent } from '$lib/format'
  import { locale, nameOf } from '$lib/i18n'
  import { m } from '$lib/paraglide/messages'
  import { prefs } from '$lib/prefs.svelte'

  let { data } = $props()
  const l = locale()

  const month = (value: string) =>
    new Intl.DateTimeFormat(l === 'ar' ? 'ar-AE-u-nu-latn' : 'en-AE', {
      month: 'short',
      year: '2-digit',
      timeZone: 'UTC',
    }).format(new Date(value))

  const warehouseName = (id: number, code: string, name: string) => {
    if (code === 'TRANSIT') return m.place_transit()
    const found = catalog.warehouse(id)
    return found ? nameOf(found) : name
  }
</script>

<PageHeader title={m.nav_valuation()} description={m.valuation_hint()}>
  {#snippet actions()}
    <Button variant="ghost" onclick={() => window.print()}><Printer />{m.print()}</Button>
  {/snippet}
</PageHeader>

<Await promise={data.report}>
  {#snippet loading()}
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 max-sm:[&>:last-child]:col-span-2">
      {#each Array(3) as _, i (i)}<Skeleton class="h-24 rounded-xl" />{/each}
    </div>
    <Skeleton class="mt-4 h-80 rounded-xl" />
  {/snippet}
  {#snippet children(r)}
    {const last = $derived(r.monthly.slice(-12))}
    {const revenue = $derived(last.reduce((s, x) => s + x.revenue, 0))}
    {const cogs = $derived(last.reduce((s, x) => s + x.cogs, 0))}
    {const skus = $derived(r.categories.reduce((s, c) => s + c.skus, 0))}
    <!-- The rows are about every warehouse, also when the total is about one. -->
    {const company = $derived(r.warehouses.reduce((s, w) => s + w.valueFils, 0))}
    {const biggest = $derived(Math.max(1, ...r.categories.map((c) => c.valueFils)))}
    <div
      class="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 max-sm:[&>:last-child]:col-span-2"
      data-valuation
    >
      <Stat label={m.stock_value()} value={money(r.totalFils, l)} hint={m.valuation_method()} />
      <Stat
        label={m.col_on_hand()}
        value={number(r.units, l)}
        hint={m.skus_n({ count: skus, n: number(skus, l) })}
      />
      <Stat
        label={m.gross_margin_12()}
        value={revenue ? percent((revenue - cogs) / revenue, l) : '—'}
        hint={m.revenue_cogs({
          revenue: money(revenue, l, { compact: true }),
          cogs: money(cogs, l, { compact: true }),
        })}
      />
    </div>

    <Card class="mt-4" fill title={m.monthly_title()} description={m.monthly_hint()}>
      <Bars
        title={m.monthly_title()}
        rows={r.monthly.map((x) => ({ label: month(x.month), revenue: x.revenue, cogs: x.cogs }))}
        series={[
          { key: 'revenue', label: m.revenue(), color: 'var(--color-chart-1)' },
          { key: 'cogs', label: m.cogs(), color: 'var(--color-chart-2)' },
        ]}
        format={(v) => money(v, l)}
        tick={(v) => money(v, l, { compact: true })}
        every={2}
      />
    </Card>

    <div class="mt-4 grid gap-4 xl:grid-cols-2">
      <Card
        title={m.by_warehouse()}
        description={prefs.warehouse ? m.company_wide() : undefined}
        padded={false}
      >
        <div class="scroll-thin overflow-x-auto">
          <table class="table">
            <thead>
              <tr>
                <th>{m.warehouse()}</th>
                <th class="text-end">{m.col_on_hand()}</th>
                <th class="text-end">{m.col_skus()}</th>
                <th class="text-end">{m.col_value()}</th>
                <th class="text-end">{m.share()}</th>
              </tr>
            </thead>
            <tbody>
              {#each r.warehouses as w (w.warehouseId)}
                <tr>
                  <td>
                    <span class="font-medium">{w.code === 'TRANSIT' ? '—' : w.code}</span>
                    <span class="text-muted-foreground">{warehouseName(w.warehouseId, w.code, w.name)}</span>
                  </td>
                  <td class="num text-end">{number(w.units, l)}</td>
                  <td class="num text-end">{number(w.skus, l)}</td>
                  <td class="num text-end">{money(w.valueFils, l)}</td>
                  <td class="num text-end text-muted-foreground">
                    {percent(w.valueFils / Math.max(1, company), l)}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title={m.by_category()}>
        <ul class="grid gap-3">
          {#each r.categories as c (c.categoryId)}
            <li class="text-sm">
              <div class="flex items-baseline justify-between gap-3">
                <span class="inline-flex items-center gap-2 font-medium">
                  <span class="size-2.5 rounded-full" style:background={c.color} aria-hidden="true"
                  ></span>{nameOf(c)}
                </span>
                <span class="num">{money(c.valueFils, l)}</span>
              </div>
              <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  class="h-full rounded-full"
                  style:background={c.color}
                  style:width="{(c.valueFils / biggest) * 100}%"
                ></div>
              </div>
            </li>
          {/each}
        </ul>
      </Card>
    </div>
  {/snippet}
</Await>
