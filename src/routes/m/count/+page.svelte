<script lang="ts">
  import Check from '@lucide/svelte/icons/check'
  import ChevronRight from '@lucide/svelte/icons/chevron-right'
  import CloudUpload from '@lucide/svelte/icons/cloud-upload'
  import EyeOff from '@lucide/svelte/icons/eye-off'
  import Send from '@lucide/svelte/icons/send'
  import OldList from '$lib/components/OldList.svelte'
  import Refused from '$lib/components/Refused.svelte'
  import Scanner from '$lib/components/Scanner.svelte'
  import StatusBadge from '$lib/components/StatusBadge.svelte'
  import Badge from '$lib/components/ui/Badge.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Empty from '$lib/components/ui/Empty.svelte'
  import Skeleton from '$lib/components/ui/Skeleton.svelte'
  import type { Schemas } from '$lib/api/client'
  import { number } from '$lib/format'
  import { href, locale, nameOf } from '$lib/i18n'
  import { countReason, unitLabel, unitsLabel } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'
  import type { OutboxEntry } from '$lib/outbox'
  import { prefs } from '$lib/prefs.svelte'
  import { session } from '$lib/session.svelte'
  import { status } from '$lib/status.svelte'
  import { sync } from '$lib/sync.svelte'
  import { cn } from '$lib/utils'

  let { data } = $props()
  const l = locale()

  let sessions = $state<Schemas['ListCountSessionsRow'][] | null>(null)
  let loaded = $state<Schemas['CountSession'] | null>(null)
  const count = $derived(loaded?.id === data.id ? loaded : null)
  /** When the count on screen was asked for: what was entered after that is not in it yet. */
  let asked = $state(0)
  let old = $state<{ list: number | null; count: number | null }>({ list: null, count: null })
  let busy = $state(false)
  let failed = $state(false)
  let typed = $state<Record<number, number | null | undefined>>({})
  /** When each number was typed. The API compares it with the books of that moment, however late it arrives. */
  let typedAt: Record<number, string> = {}
  let note = $state('')
  let focus = $state<number | null>(null)

  $effect(() => {
    let current = true
    const fail = () => {
      if (current) failed = true
    }
    data.sessions.then((answer) => {
      if (!current) return
      sessions = answer.value
      old.list = answer.old ? answer.asked : null
    }, fail)
    data.count?.then((answer) => {
      if (!current) return
      loaded = answer.value
      asked = answer.asked
      old.count = answer.old ? answer.asked : null
    }, fail)
    return () => {
      current = false
      failed = false
    }
  })

  const scope = $derived(`count:${data.id}`)
  $effect(() => {
    // The switcher above shows the warehouse of the count, not the last choice.
    prefs.document = count?.warehouseId ?? null
    return () => (prefs.document = null)
  })
  $effect(() => {
    void data.id
    typed = {}
    note = ''
    focus = null
  })
  const perLine = (entries: OutboxEntry[]) =>
    new Map(
      entries
        .filter((e) => e.path.endsWith('/entries'))
        .map((e) => {
          const body = e.body as Schemas['CountEntry']
          return [body.lineId, body.countedQty] as const
        }),
    )
  // Counted here and not in the list yet. A refused number is not among them, so its line is open again.
  const unsettled = $derived(sync.unsettled(scope, asked))
  const counted = $derived(perLine(unsettled))
  const waitingLines = $derived(perLine(sync.waiting(scope)))
  const submitted = $derived(unsettled.some((e) => e.path.endsWith('/submit')))
  const lines = $derived([...(count?.lines ?? [])].sort((a, b) => (a.pickSeq ?? 0) - (b.pickSeq ?? 0)))
  const countedOf = (line: Schemas['CountLine']) => counted.get(line.id) ?? line.countedQty
  const left = $derived(
    lines.filter((line) => countedOf(line) === null || countedOf(line) === undefined).length,
  )

  async function save(line: Schemas['CountLine']) {
    const value = typed[line.id]
    if (value === undefined || value === null || !count || busy) return
    busy = true
    const saved = await sync.queue({
      method: 'POST',
      path: `/api/counts/${count.id}/entries`,
      body: { lineId: line.id, countedQty: value, countedAt: typedAt[line.id] ?? new Date().toISOString() },
      label: m.m_count_label({ qty: value, sku: line.sku, bin: line.locationCode }),
      scope,
      slot: `count-line:${line.id}`,
    })
    busy = false
    note = !saved ? m.m_not_saved() : status.online ? m.m_sent() : m.m_saved_offline()
    if (!saved) return
    delete typed[line.id]
    const next = lines.find((x) => x.id !== line.id && countedOf(x) == null)
    focus = next?.id ?? null
    if (next) setTimeout(() => document.getElementById(`count-${next.id}`)?.focus(), 50)
  }

  async function submit() {
    if (!count || busy) return
    busy = true
    const saved = await sync.queue({
      method: 'POST',
      path: `/api/counts/${count.id}/submit`,
      body: {},
      label: m.m_submit_label({ number: count.number }),
      scope,
      slot: `count-submit:${count.id}`,
    })
    busy = false
    note = !saved ? m.m_not_saved() : status.online ? m.count_submitted() : m.m_saved_offline()
  }

  function scanned(code: string) {
    note = ''
    const line =
      lines.find((x) => x.locationCode === code) ??
      lines.find((x) => (x.gtin === code || x.sku === code) && countedOf(x) == null)
    if (!line) {
      note = m.m_scan_nothing({ code })
      return
    }
    focus = line.id
    document.getElementById(`count-${line.id}`)?.focus()
  }
</script>

<svelte:head><title>{m.m_count()} · {m.the_system()}</title></svelte:head>

<OldList at={data.id ? old.count : old.list} />
{#if !data.id}
  <h1 class="text-2xl font-semibold tracking-tight">{m.m_count()}</h1>
  <p class="mt-1 text-sm text-muted-foreground">{m.m_count_pick()}</p>
  {#if !sessions}
    {#if failed}<Empty tone="error" title={m.error_load()} text={m.m_need_network()} />{:else}<Skeleton
        class="mt-4 h-40 rounded-2xl"
      />{/if}
  {:else if sessions.length === 0}
    <Empty tone="done" title={m.m_count_none()} text={m.m_count_none_hint()} />
  {:else}
    <ul class="mt-4 divide-y rounded-2xl border bg-card">
      {#each sessions as s (s.id)}
        <li>
          <a
            href={href(`/m/count?id=${s.id}`)}
            class="flex min-h-16 items-center justify-between gap-3 px-4 py-3"
            data-count-session={s.number}
          >
            <span class="min-w-0">
              <span class="num block font-semibold">{s.number}</span>
              <span class="block text-[13px] text-muted-foreground">
                {countReason(s.reason)} · {m.counted_of({ counted: s.counted, total: s.lines })}
              </span>
            </span>
            <span class="flex items-center gap-2">
              {#if s.blind}<EyeOff class="size-4 text-muted-foreground" aria-label={m.blind()} />{/if}
              <ChevronRight class="size-5 text-muted-foreground rtl:rotate-180" />
            </span>
          </a>
        </li>
      {/each}
    </ul>
  {/if}
{:else if !count}
  {#if failed}<Empty tone="error" title={m.error_load()} text={m.m_need_network()} />{:else}<Skeleton
      class="h-72 rounded-2xl"
    />{/if}
{:else}
  <div class="flex items-start justify-between gap-3">
    <div>
      <h1 class="num text-2xl font-semibold tracking-tight">{count.number}</h1>
      <p class="mt-1 text-sm text-muted-foreground">
        {countReason(count.reason)} · {m.m_left({ count: left })}
      </p>
    </div>
    <StatusBadge kind="count" status={count.status} />
  </div>
  {#if count.blind}<p class="mt-3 flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-sm">
      <EyeOff class="size-4" />{m.count_blind_hint()}
    </p>{/if}

  <div class="mt-4"><Scanner onscan={scanned} label={m.m_count_scan()} /></div>
  {#if note}<p class="mt-3 rounded-lg bg-muted px-3 py-2 text-sm" role="status" data-count-note>
      {note}
    </p>{/if}

  {#if count.status !== 'open'}
    <Empty tone="done" title={m.m_count_closed()} />
  {:else}
    <ul class="mt-4 grid gap-3" data-phone-count-lines>
      {#each lines as line (line.id)}
        {const value = $derived(countedOf(line))}
        {const waiting = $derived(waitingLines.has(line.id))}
        <li
          class={cn(
            'rounded-2xl border bg-card p-4 shadow-soft',
            focus === line.id && 'border-primary ring-2 ring-primary/30',
          )}
          data-phone-line={line.id}
        >
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="num text-lg font-semibold">{line.locationCode}</p>
              <p class="truncate text-sm">{nameOf(line)}</p>
              <p class="num text-[13px] text-muted-foreground">
                {line.sku}{line.lotCode ? ` · ${line.lotCode}` : ''}
              </p>
            </div>
            {#if value !== null && value !== undefined}
              <Badge tone={waiting ? 'warning' : 'success'}>
                {#if waiting}<CloudUpload class="size-3.5" />{:else}<Check class="size-3.5" />{/if}
                {number(value, l)}
                {unitsLabel(line.uom, value)}
              </Badge>
            {/if}
          </div>
          <Refused {scope} slot="count-line:{line.id}" />
          {#if session.can('admin', 'manager', 'staff') && !submitted}
            <form class="mt-3 flex gap-2" onsubmit={(e) => (e.preventDefault(), save(line))}>
              <label class="min-w-0 flex-1">
                <span class="sr-only">{m.counted_qty_for({ item: line.sku, bin: line.locationCode })}</span>
                <input
                  id="count-{line.id}"
                  class="input num h-12 text-lg"
                  type="number"
                  min="0"
                  max="1000000"
                  inputmode="numeric"
                  placeholder={value === null || value === undefined
                    ? m.m_how_many({ uom: unitLabel(line.uom) })
                    : String(value)}
                  bind:value={typed[line.id]}
                  oninput={() => (typedAt[line.id] = new Date().toISOString())}
                  onfocus={() => (focus = line.id)}
                  data-phone-qty
                />
              </label>
              <Button type="submit" size="lg" disabled={busy || typed[line.id] == null} data-phone-save>
                {m.save()}
              </Button>
            </form>
          {/if}
        </li>
      {/each}
    </ul>
    {#if session.can('admin', 'manager', 'staff')}
      <Refused {scope} slot="count-submit:{count.id}" />
      <Button
        size="lg"
        class="mt-5 h-14 w-full text-base"
        disabled={busy || left > 0 || submitted}
        onclick={submit}
        data-phone-submit
      >
        <Send />{submitted
          ? m.m_submitted()
          : m.count_submit({ counted: lines.length - left, total: lines.length })}
      </Button>
    {/if}
  {/if}
{/if}
