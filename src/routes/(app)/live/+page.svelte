<script lang="ts">
  import { page } from '$app/state'
  import ChevronLeft from '@lucide/svelte/icons/chevron-left'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import Radio from '@lucide/svelte/icons/radio'
  import ActivityList from '$lib/components/ActivityList.svelte'
  import PageHeader from '$lib/components/PageHeader.svelte'
  import Tabs from '$lib/components/Tabs.svelte'
  import Await from '$lib/components/ui/Await.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Card from '$lib/components/ui/Card.svelte'
  import Empty from '$lib/components/ui/Empty.svelte'
  import Skeleton from '$lib/components/ui/Skeleton.svelte'
  import { relative } from '$lib/format'
  import { locale } from '$lib/i18n'
  import { live } from '$lib/live.svelte'
  import { m } from '$lib/paraglide/messages'
  import { cn, withQuery } from '$lib/utils'

  let { data } = $props()
  const l = locale()

  const words = $derived(
    live.status === 'live'
      ? m.live_on()
      : live.status === 'retrying'
        ? m.live_retrying()
        : live.status === 'connecting'
          ? m.live_connecting()
          : m.live_off(),
  )
</script>

<PageHeader title={m.nav_live()} description={m.live_hint()} />

<div class="grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
  <div class="grid content-start gap-4">
    <Card>
      <div class="flex items-start gap-3" data-live-status={live.status}>
        <span class="relative mt-1 flex size-3">
          {#if live.status === 'live'}<span
              class="absolute inline-flex size-full animate-ping rounded-full bg-success/60 motion-reduce:animate-none"
            ></span>{/if}
          <span
            class={cn(
              'relative inline-flex size-3 rounded-full',
              live.status === 'live'
                ? 'bg-success'
                : live.status === 'retrying'
                  ? 'bg-accent'
                  : 'bg-muted-foreground',
            )}
          ></span>
        </span>
        <div>
          <p class="font-medium">{words}</p>
          <p class="text-sm text-muted-foreground">
            {live.since ? m.live_since({ when: relative(live.since, l) }) : m.live_how()}
          </p>
        </div>
      </div>
      <p class="mt-4 text-[13px] text-muted-foreground">{m.live_explain()}</p>
    </Card>

    <Card title={m.live_arriving()} description={m.live_arriving_hint()}>
      {#if live.events.length === 0}
        <div class="flex flex-col items-center gap-2 py-6 text-center text-sm text-muted-foreground">
          <Radio class="size-6 text-primary/70" />
          {m.live_waiting()}
        </div>
      {:else}
        <div data-live-events>
          <ActivityList
            rows={live.events.slice(0, 30).map((e) => ({ ...e, entityId: e.entityId ?? null }))}
          />
        </div>
      {/if}
    </Card>
  </div>

  <Card title={m.live_history()} padded={false}>
    {#snippet actions()}
      <Tabs
        label={m.filter_label()}
        options={[
          { value: 'all', label: m.filter_all() },
          { value: 'people', label: m.people_only() },
        ]}
        value={data.people ? 'people' : 'all'}
        to={(v) => withQuery(page.url, { people: v === 'people' ? 1 : undefined, before: undefined })}
      />
    {/snippet}
    <Await promise={data.history}>
      {#snippet loading()}<div class="space-y-2 p-4">
          {#each Array(8) as _, i (i)}<Skeleton class="h-12" />{/each}
        </div>{/snippet}
      {#snippet children(rows)}
        {#if rows.length === 0}
          <Empty title={m.live_history_none()} />
        {:else}
          <div class="px-3 py-2" data-history>
            <ActivityList rows={rows.slice(0, 40)} />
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
              href={rows.length > 40 ? withQuery(page.url, { before: rows[39].id }) : undefined}
              disabled={rows.length <= 40}
              aria-disabled={rows.length <= 40}
              data-sveltekit-noscroll
            >
              {m.older()}<ChevronRight class="rtl:rotate-180" />
            </Button>
          </nav>
        {/if}
      {/snippet}
    </Await>
  </Card>
</div>
