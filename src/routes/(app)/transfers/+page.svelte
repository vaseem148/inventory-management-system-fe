<script lang="ts">
  import { page } from '$app/state'
  import ArrowRight from '@lucide/svelte/icons/arrow-right'
  import Plus from '@lucide/svelte/icons/plus'
  import PageHeader from '$lib/components/PageHeader.svelte'
  import Pager from '$lib/components/Pager.svelte'
  import SearchBox from '$lib/components/SearchBox.svelte'
  import StatusBadge from '$lib/components/StatusBadge.svelte'
  import Tabs from '$lib/components/Tabs.svelte'
  import Await from '$lib/components/ui/Await.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Empty from '$lib/components/ui/Empty.svelte'
  import Skeleton from '$lib/components/ui/Skeleton.svelte'
  import NewTransfer from './NewTransfer.svelte'
  import { number, when } from '$lib/format'
  import { href, locale } from '$lib/i18n'
  import { m } from '$lib/paraglide/messages'
  import { session } from '$lib/session.svelte'
  import { withQuery } from '$lib/utils'

  let { data } = $props()
  const l = locale()
  let creating = $state(false)

  const views = [
    { value: 'open' as const, label: m.tr_view_open() },
    { value: 'draft' as const, label: m.tr_draft() },
    { value: 'in_transit' as const, label: m.tr_in_transit() },
    { value: 'received' as const, label: m.tr_received() },
    { value: 'cancelled' as const, label: m.status_cancelled() },
    { value: 'all' as const, label: m.filter_all() },
  ]
</script>

<PageHeader title={m.nav_transfers()} description={m.transfers_hint()}>
  {#snippet actions()}
    {#if session.can('admin', 'manager')}
      <Button onclick={() => (creating = true)} data-new-transfer><Plus />{m.tr_new()}</Button>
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
  <SearchBox class="w-full sm:w-72" label={m.tr_search()} data-transfers-search />
</div>

<div class="overflow-hidden rounded-xl border bg-card shadow-soft">
  <Await promise={data.transfers}>
    {#snippet loading()}<div class="space-y-2 p-4">
        {#each Array(6) as _, i (i)}<Skeleton class="h-10" />{/each}
      </div>{/snippet}
    {#snippet children(transfers)}
      {#if transfers.length === 0}
        {#if data.query.q}
          <Empty title={m.no_rows()} text={m.tr_none_hint()} />
        {:else}
          <Empty tone="done" title={m.tr_none()} />
        {/if}
      {:else}
        <div class="scroll-thin overflow-x-auto">
          <table class="table" data-transfers>
            <thead>
              <tr>
                <th>{m.col_number()}</th>
                <th>{m.col_route()}</th>
                <th>{m.col_status()}</th>
                <th class="text-end">{m.col_qty()}</th>
                <th class="max-md:hidden">{m.created()}</th>
                <th class="max-lg:hidden">{m.note()}</th>
              </tr>
            </thead>
            <tbody>
              {#each transfers as t (t.id)}
                <tr>
                  <td><a class="num link" href={href(`/transfers/${t.id}`)}>{t.number}</a></td>
                  <td class="whitespace-nowrap">
                    <span class="font-medium">{t.fromCode}</span>
                    <ArrowRight
                      class="inline size-4 text-muted-foreground rtl:rotate-180"
                      aria-label={m.to()}
                    />
                    <span class="font-medium">{t.toCode}</span>
                  </td>
                  <td><StatusBadge kind="transfer" status={t.status} /></td>
                  <td class="num text-end">{number(t.status === 'received' ? t.qtyReceived : t.qty, l)}</td>
                  <td class="num text-muted-foreground max-md:hidden">{when(t.createdAt, l)}</td>
                  <td class="max-w-72 truncate text-muted-foreground max-lg:hidden">{t.note || '—'}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        <Pager
          offset={data.query.offset}
          limit={data.query.limit}
          count={transfers.length}
          total={transfers[0]?.total}
          to={(offset) => withQuery(page.url, { offset: offset || undefined })}
        />
      {/if}
    {/snippet}
  </Await>
</div>

<NewTransfer bind:open={creating} />
