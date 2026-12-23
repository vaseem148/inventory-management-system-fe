<script lang="ts">
  import { goto } from '$app/navigation'
  import { page } from '$app/state'
  import Download from '@lucide/svelte/icons/download'
  import Snowflake from '@lucide/svelte/icons/snowflake'
  import Thermometer from '@lucide/svelte/icons/thermometer'
  import PageHeader from '$lib/components/PageHeader.svelte'
  import Pager from '$lib/components/Pager.svelte'
  import SearchBox from '$lib/components/SearchBox.svelte'
  import Tabs from '$lib/components/Tabs.svelte'
  import Await from '$lib/components/ui/Await.svelte'
  import Badge from '$lib/components/ui/Badge.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Empty from '$lib/components/ui/Empty.svelte'
  import Skeleton from '$lib/components/ui/Skeleton.svelte'
  import { act } from '$lib/act'
  import { catalog } from '$lib/catalog.svelte'
  import { download } from '$lib/download'
  import { daysUntil, day, money, number } from '$lib/format'
  import { href, locale, nameOf } from '$lib/i18n'
  import { storageLabel } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'
  import { withQuery } from '$lib/utils'

  let { data } = $props()
  const l = locale()

  function go(changes: Record<string, string | number | undefined>) {
    void goto(withQuery(page.url, { ...changes, offset: undefined }), {
      keepFocus: true,
      noScroll: true,
      replaceState: true,
    })
  }

  const filter = $derived(data.query.filter ?? '')
  const filters = [
    { value: '', label: m.filter_all() },
    { value: 'low', label: m.filter_low() },
    { value: 'out', label: m.filter_out() },
    { value: 'in_stock', label: m.filter_in_stock() },
    { value: 'expiring', label: m.filter_expiring() },
    { value: 'held', label: m.filter_held() },
    { value: 'overstock', label: m.filter_overstock() },
  ]

  const cover = (available: number, meanDaily: number | null) =>
    meanDaily && meanDaily > 0 ? Math.floor(available / meanDaily) : null
</script>

<PageHeader title={m.nav_items()} description={m.items_hint()}>
  {#snippet actions()}
    <Button
      variant="secondary"
      onclick={() => act(() => download('/api/items/export.csv', 'makhzan-items.csv'), { refresh: false })}
    >
      <Download />{m.export_csv()}
    </Button>
  {/snippet}
</PageHeader>

<div class="mb-4 flex flex-col gap-3">
  <Tabs
    label={m.filter_label()}
    options={filters}
    value={filter}
    to={(value) => withQuery(page.url, { filter: value, offset: undefined })}
  />
  <div class="grid grid-cols-2 gap-3 lg:grid-cols-[minmax(0,1.6fr)_repeat(5,minmax(0,1fr))]">
    <SearchBox class="max-lg:col-span-2" label={m.search_items()} data-items-search />
    <label>
      <span class="sr-only">{m.category()}</span>
      <select
        class="input"
        value={String(data.query.category ?? '')}
        onchange={(e) => go({ category: e.currentTarget.value })}
      >
        <option value="">{m.any_category()}</option>
        {#each catalog.categories as c (c.id)}<option value={String(c.id)}>{nameOf(c)}</option>{/each}
      </select>
    </label>
    <label>
      <span class="sr-only">{m.abc_class()}</span>
      <select class="input" value={data.query.abc ?? ''} onchange={(e) => go({ abc: e.currentTarget.value })}>
        <option value="">{m.any_class()}</option>
        {#each ['A', 'B', 'C'] as abc (abc)}<option value={abc}>{m.class_n({ abc })}</option>{/each}
      </select>
    </label>
    <label>
      <span class="sr-only">{m.xyz_class()}</span>
      <select class="input" value={data.query.xyz ?? ''} onchange={(e) => go({ xyz: e.currentTarget.value })}>
        <option value="">{m.any_demand()}</option>
        <option value="X">X · {m.xyz_x()}</option>
        <option value="Y">Y · {m.xyz_y()}</option>
        <option value="Z">Z · {m.xyz_z()}</option>
      </select>
    </label>
    <label>
      <span class="sr-only">{m.storage()}</span>
      <select
        class="input"
        value={data.query.storage ?? ''}
        onchange={(e) => go({ storage: e.currentTarget.value })}
      >
        <option value="">{m.any_storage()}</option>
        {#each ['ambient', 'chilled', 'frozen'] as s (s)}<option value={s}>{storageLabel(s)}</option>{/each}
      </select>
    </label>
    <label class="max-lg:col-span-2">
      <span class="sr-only">{m.sort_by()}</span>
      <select
        class="input"
        value={data.query.sort ?? ''}
        onchange={(e) => go({ sort: e.currentTarget.value })}
      >
        <option value="">{m.sort_default()}</option>
        <option value="sku">{m.sort_sku()}</option>
        <option value="name">{m.sort_name()}</option>
        <option value="value">{m.sort_value()}</option>
        <option value="available">{m.sort_available()}</option>
        <option value="cover">{m.sort_cover()}</option>
      </select>
    </label>
  </div>
</div>

<div class="overflow-hidden rounded-xl border bg-card shadow-soft">
  <Await promise={data.page}>
    {#snippet loading()}
      <div class="space-y-2 p-4">
        {#each Array(8) as _, i (i)}<Skeleton class="h-10" />{/each}
      </div>
    {/snippet}
    {#snippet children(result)}
      {#if result.items.length === 0}
        <Empty title={m.items_none()} text={m.items_none_hint()} />
      {:else}
        <div class="scroll-thin overflow-x-auto">
          <table class="table" data-items>
            <thead>
              <tr>
                <th>{m.col_item()}</th>
                <th class="max-md:hidden">{m.storage()}</th>
                <th>{m.col_class()}</th>
                <th class="text-end">{m.col_on_hand()}</th>
                <th class="text-end" title={m.available_hint()}>{m.col_available()}</th>
                <th class="text-end max-sm:hidden">{m.col_cover()}</th>
                <th class="max-lg:hidden">{m.col_next_expiry()}</th>
                <th class="text-end max-sm:hidden">{m.col_value()}</th>
              </tr>
            </thead>
            <tbody>
              {#each result.items as item (item.id)}
                {const days = $derived(cover(item.available, item.meanDaily))}
                {const expiry = $derived(item.nextExpiry ? daysUntil(item.nextExpiry) : null)}
                <tr>
                  <td class="min-w-56">
                    <a href={href(`/items/${item.id}`)} class="group flex min-h-11 items-center gap-3">
                      <span
                        class="size-2.5 shrink-0 rounded-full"
                        style:background={item.categoryColor}
                        aria-hidden="true"
                      ></span>
                      <span class="min-w-0">
                        <span class="block font-medium group-hover:text-primary group-hover:underline">
                          {nameOf(item)}
                        </span>
                        <span class="num block text-[13px] text-muted-foreground">
                          {item.sku} · {l === 'ar'
                            ? (catalog.categories.find((c) => c.id === item.categoryId)?.nameAr ??
                              item.category)
                            : item.category}
                        </span>
                      </span>
                    </a>
                  </td>
                  <td class="max-md:hidden">
                    <span class="inline-flex items-center gap-1.5 text-muted-foreground">
                      {#if item.storage === 'frozen'}<Snowflake
                          class="size-4 text-info"
                        />{:else if item.storage === 'chilled'}<Thermometer class="size-4 text-info" />{/if}
                      {storageLabel(item.storage)}
                    </span>
                  </td>
                  <td>
                    {#if item.abc}
                      <Badge tone={item.abc === 'A' ? 'primary' : item.abc === 'B' ? 'accent' : 'neutral'}>
                        {item.abc}{item.xyz ?? ''}
                      </Badge>
                    {/if}
                  </td>
                  <td class="num text-end">{number(item.onHand, l)}</td>
                  <td class="num text-end">
                    <span class={item.low ? 'font-semibold text-danger' : ''}>
                      {number(item.available, l)}
                    </span>
                    {#if item.held}<span
                        class="block text-[13px] whitespace-nowrap text-muted-foreground max-sm:hidden"
                      >
                        {m.held_n({ qty: number(item.held, l) })}
                      </span>{/if}
                  </td>
                  <td class="num text-end text-muted-foreground max-sm:hidden">
                    {days === null ? '—' : m.days_n({ days, n: number(days, l) })}
                  </td>
                  <td class="max-lg:hidden">
                    {#if item.nextExpiry && expiry !== null}
                      <span
                        class={expiry < 0
                          ? 'text-danger'
                          : expiry <= 30
                            ? 'text-accent-foreground dark:text-warning'
                            : 'text-muted-foreground'}
                      >
                        {day(item.nextExpiry, l)}
                      </span>
                    {:else}<span class="text-muted-foreground">—</span>{/if}
                  </td>
                  <td class="num text-end max-sm:hidden">{money(item.valueFils, l)}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        <Pager
          offset={data.query.offset}
          limit={data.query.limit}
          count={result.items.length}
          total={result.total}
          to={(offset) => withQuery(page.url, { offset: offset || undefined })}
        />
      {/if}
    {/snippet}
  </Await>
</div>
