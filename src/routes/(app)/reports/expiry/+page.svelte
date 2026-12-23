<script lang="ts">
  import { page } from '$app/state'
  import PageHeader from '$lib/components/PageHeader.svelte'
  import Stat from '$lib/components/Stat.svelte'
  import StatusBadge from '$lib/components/StatusBadge.svelte'
  import Tabs from '$lib/components/Tabs.svelte'
  import Await from '$lib/components/ui/Await.svelte'
  import Badge from '$lib/components/ui/Badge.svelte'
  import Empty from '$lib/components/ui/Empty.svelte'
  import Skeleton from '$lib/components/ui/Skeleton.svelte'
  import { day, money, number } from '$lib/format'
  import { href, locale, nameOf } from '$lib/i18n'
  import { unitsLabel } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'
  import { withQuery } from '$lib/utils'

  let { data } = $props()
  const l = locale()
  const windows = [30, 60, 90, 180].map((d) => ({
    value: String(d),
    label: m.within_days({ days: d, n: String(d) }),
  }))
</script>

<PageHeader title={m.nav_expiry()} description={m.expiry_hint()}>
  {#snippet actions()}
    <Tabs
      label={m.window()}
      options={windows}
      value={String(data.days)}
      to={(v) => withQuery(page.url, { days: v === '30' ? undefined : v })}
    />
  {/snippet}
</PageHeader>

<Await promise={data.lots}>
  {#snippet loading()}
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 max-sm:[&>:last-child]:col-span-2">
      {#each Array(3) as _, i (i)}<Skeleton class="h-24 rounded-xl" />{/each}
    </div>
    <Skeleton class="mt-4 h-96 rounded-xl" />
  {/snippet}
  {#snippet children(lots)}
    {const expired = $derived(lots.filter((x) => x.daysLeft < 0))}
    {const value = $derived(lots.reduce((s, x) => s + x.valueFils, 0))}
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 max-sm:[&>:last-child]:col-span-2">
      <Stat
        label={m.lots_at_risk()}
        value={number(lots.length, l)}
        hint={m.within_days({ days: data.days, n: String(data.days) })}
        tone={lots.length ? 'warn' : 'good'}
      />
      <Stat
        label={m.value_at_risk()}
        value={money(value, l)}
        hint={m.at_cost()}
        tone={value ? 'warn' : 'good'}
      />
      <Stat
        label={m.already_expired()}
        value={number(expired.length, l)}
        hint={m.expired_hint()}
        tone={expired.length ? 'bad' : 'good'}
      />
    </div>
    <div class="mt-4 overflow-hidden rounded-xl border bg-card shadow-soft">
      {#if lots.length === 0}
        <Empty tone="done" title={m.dash_expiring_none()} />
      {:else}
        <div class="scroll-thin overflow-x-auto">
          <table class="table" data-expiry>
            <thead>
              <tr>
                <th>{m.col_expiry()}</th>
                <th>{m.col_item()}</th>
                <th>{m.col_lot()}</th>
                <th>{m.warehouse()}</th>
                <th>{m.col_status()}</th>
                <th class="text-end">{m.col_on_hand()}</th>
                <th class="text-end">{m.col_value()}</th>
              </tr>
            </thead>
            <tbody>
              {#each lots as lot (`${lot.lotId}-${lot.warehouseId}`)}
                <tr>
                  <td class="whitespace-nowrap">
                    <span class="num block">{lot.expiresOn ? day(lot.expiresOn, l) : '—'}</span>
                    {#if lot.daysLeft < 0}<Badge tone="danger">
                        {m.expired_days({ days: -lot.daysLeft, n: number(-lot.daysLeft, l) })}
                      </Badge>
                    {:else}<Badge
                        tone={lot.daysLeft <= 7 ? 'danger' : lot.daysLeft <= 30 ? 'warning' : 'neutral'}
                      >
                        {lot.daysLeft === 0
                          ? m.today_word()
                          : m.days_left({ days: lot.daysLeft, n: number(lot.daysLeft, l) })}
                      </Badge>{/if}
                  </td>
                  <td>
                    <a class="link" href={href(`/items/${lot.itemId}`)}>{nameOf(lot)}</a><span
                      class="num block text-[13px] text-muted-foreground"
                    >
                      {lot.sku}
                    </span>
                  </td>
                  <td class="num">{lot.lotCode}</td>
                  <td>{lot.warehouseCode}</td>
                  <td><StatusBadge kind="lot" status={lot.status} /></td>
                  <td class="num text-end">
                    {number(lot.units, l)}
                    <span class="text-muted-foreground">{unitsLabel(lot.uom, lot.units)}</span>
                  </td>
                  <td class="num text-end">{money(lot.valueFils, l)}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    </div>
  {/snippet}
</Await>
