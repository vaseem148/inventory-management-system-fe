<script lang="ts">
  import { page } from '$app/state'
  import EyeOff from '@lucide/svelte/icons/eye-off'
  import Plus from '@lucide/svelte/icons/plus'
  import Smartphone from '@lucide/svelte/icons/smartphone'
  import PageHeader from '$lib/components/PageHeader.svelte'
  import Pager from '$lib/components/Pager.svelte'
  import SearchBox from '$lib/components/SearchBox.svelte'
  import StatusBadge from '$lib/components/StatusBadge.svelte'
  import Tabs from '$lib/components/Tabs.svelte'
  import Await from '$lib/components/ui/Await.svelte'
  import Badge from '$lib/components/ui/Badge.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Card from '$lib/components/ui/Card.svelte'
  import Empty from '$lib/components/ui/Empty.svelte'
  import Skeleton from '$lib/components/ui/Skeleton.svelte'
  import NewCount from './NewCount.svelte'
  import { catalog } from '$lib/catalog.svelte'
  import { day, money, number, when } from '$lib/format'
  import { href, locale, nameOf } from '$lib/i18n'
  import { countReason } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'
  import { session } from '$lib/session.svelte'
  import { withQuery } from '$lib/utils'

  let { data } = $props()
  const l = locale()
  let creating = $state(false)

  const views = [
    { value: 'active' as const, label: m.cc_view_active() },
    { value: 'open' as const, label: m.cc_open() },
    { value: 'review' as const, label: m.cc_review() },
    { value: 'closed' as const, label: m.cc_closed() },
    { value: 'cancelled' as const, label: m.status_cancelled() },
    { value: 'all' as const, label: m.filter_all() },
  ]
</script>

<PageHeader title={m.nav_counts()} description={m.counts_hint()}>
  {#snippet actions()}
    {#if session.can('admin', 'manager', 'staff')}
      <Button variant="secondary" href={href('/m/count')}><Smartphone />{m.count_on_phone()}</Button>
    {/if}
    {#if session.can('admin', 'manager')}
      <Button onclick={() => (creating = true)} data-new-count><Plus />{m.cc_new()}</Button>
    {/if}
  {/snippet}
</PageHeader>

<div class="grid gap-4 xl:grid-cols-3">
  <div class="xl:col-span-2">
    <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
      <Tabs
        label={m.filter_label()}
        options={views}
        value={data.view}
        to={(v) => withQuery(page.url, { status: v === 'active' ? undefined : v, offset: undefined })}
      />
      <SearchBox class="w-full sm:w-56" label={m.cc_search()} data-counts-search />
    </div>
    <div class="overflow-hidden rounded-xl border bg-card shadow-soft">
      <Await promise={data.counts}>
        {#snippet loading()}<div class="space-y-2 p-4">
            {#each Array(6) as _, i (i)}<Skeleton class="h-10" />{/each}
          </div>{/snippet}
        {#snippet children(counts)}
          {#if counts.length === 0}
            {#if data.query.q}
              <Empty title={m.no_rows()} text={m.tr_none_hint()} />
            {:else}
              <Empty tone="done" title={m.cc_none()} />
            {/if}
          {:else}
            <div class="scroll-thin overflow-x-auto">
              <table class="table" data-counts>
                <thead>
                  <tr>
                    <th>{m.col_number()}</th>
                    <th>{m.warehouse()}</th>
                    <th>{m.col_status()}</th>
                    <th class="max-md:hidden">{m.reason()}</th>
                    <th class="text-end">{m.counted()}</th>
                    <th class="text-end max-sm:hidden">{m.variance_value()}</th>
                  </tr>
                </thead>
                <tbody>
                  {#each counts as c (c.id)}
                    <tr>
                      <td class="whitespace-nowrap">
                        <a class="num link" href={href(`/counts/${c.id}`)}>{c.number}</a>
                        {#if c.blind}<EyeOff
                            class="ms-1 inline size-3.5 text-muted-foreground"
                            aria-label={m.blind()}
                          />{/if}
                        <span class="num block text-[13px] text-muted-foreground">
                          {when(c.createdAt, l)}
                        </span>
                      </td>
                      <td>{c.warehouseCode}</td>
                      <td>
                        <StatusBadge kind="count" status={c.status} />
                        {#if c.awaitingApproval}<Badge class="ms-1" tone="warning">
                            {m.to_approve_n({ count: c.awaitingApproval })}
                          </Badge>{/if}
                      </td>
                      <td class="text-muted-foreground max-md:hidden">{countReason(c.reason)}</td>
                      <td class="num text-end">
                        <bdi dir="ltr">{number(c.counted, l)} / {number(c.lines, l)}</bdi>
                      </td>
                      <td class="num text-end max-sm:hidden">
                        <span class={c.varianceValueFils < 0 ? 'text-danger' : ''}>
                          {money(c.varianceValueFils, l)}
                        </span>
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
            <Pager
              offset={data.query.offset}
              limit={data.query.limit}
              count={counts.length}
              total={counts[0]?.total}
              to={(offset) => withQuery(page.url, { offset: offset || undefined })}
            />
          {/if}
        {/snippet}
      </Await>
    </div>
  </div>

  <Card
    title={m.cc_due()}
    description={m.cc_due_hint({ warehouse: catalog.warehouse(data.due)?.code ?? '' })}
    padded={false}
  >
    <Await promise={data.schedule}>
      {#snippet loading()}<div class="space-y-2 p-4">
          {#each Array(5) as _, i (i)}<Skeleton class="h-9" />{/each}
        </div>{/snippet}
      {#snippet children(due)}
        {#if due.length === 0}
          <Empty tone="done" title={m.cc_due_none()} />
        {:else}
          <ul class="scroll-thin max-h-[560px] divide-y overflow-y-auto">
            {#each due.slice(0, 60) as row (`${row.itemId}-${row.locationId}`)}
              <li class="flex items-center justify-between gap-3 px-5 text-sm">
                <a class="group min-w-0 py-2.5" href={href(`/items/${row.itemId}`)}>
                  <span class="link block truncate group-hover:underline">{nameOf(row)}</span>
                  <span class="num block text-[13px] text-muted-foreground">
                    {row.locationCode} · {m.class_n({ abc: row.abc })}
                  </span>
                </a>
                <span class="shrink-0 text-end text-[13px] text-muted-foreground">
                  {row.countedAt ? m.last_counted({ date: day(row.countedAt, l) }) : m.never_counted()}
                </span>
              </li>
            {/each}
          </ul>
        {/if}
      {/snippet}
    </Await>
  </Card>
</div>

<NewCount bind:open={creating} />
