<script lang="ts">
  import { tick } from 'svelte'
  import Check from '@lucide/svelte/icons/check'
  import CircleCheck from '@lucide/svelte/icons/circle-check'
  import MapPin from '@lucide/svelte/icons/map-pin'
  import Minus from '@lucide/svelte/icons/minus'
  import Plus from '@lucide/svelte/icons/plus'
  import OldList from '$lib/components/OldList.svelte'
  import Refused from '$lib/components/Refused.svelte'
  import Scanner from '$lib/components/Scanner.svelte'
  import Badge from '$lib/components/ui/Badge.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Empty from '$lib/components/ui/Empty.svelte'
  import Skeleton from '$lib/components/ui/Skeleton.svelte'
  import type { Schemas } from '$lib/api/client'
  import { daysUntil, day, number } from '$lib/format'
  import { locale, nameOf } from '$lib/i18n'
  import { m } from '$lib/paraglide/messages'
  import { ApiError } from '$lib/problem'
  import { serialsIn } from '$lib/serials'
  import { session } from '$lib/session.svelte'
  import { status } from '$lib/status.svelte'
  import { sync } from '$lib/sync.svelte'
  import { cn } from '$lib/utils'

  type Task = Schemas['PickQueueRow']

  let { data } = $props()
  const l = locale()

  let tasks = $state<Task[] | null>(null)
  let failed = $state<unknown>(null)
  /** When the list on screen was asked for: what was sent after that is not in it yet. */
  let asked = $state(0)
  let old = $state<number | null>(null)
  let current = $state<number | null>(null)
  let busy = $state(false)
  let qty = $state(0)
  /** What was typed or scanned; until then the numbers that the API suggests, as many as are picked. */
  let typed = $state<string | null>(null)
  let checked = $state<{ bin: boolean; item: boolean }>({ bin: false, item: false })
  let note = $state('')

  $effect(() => {
    let latest = true
    data.queue.then(
      (answer) => {
        if (!latest) return
        tasks = answer.value
        asked = answer.asked
        old = answer.old ? answer.asked : null
        failed = null
      },
      (error: unknown) => {
        if (latest) failed = error
      },
    )
    return () => {
      latest = false
    }
  })

  const scope = $derived(`pick:${data.warehouse}`)
  // Confirmed here and not in the list yet. A refused pick is not among them, so its task comes back.
  const confirmed = $derived(new Set(sync.unsettled(scope, asked).map((entry) => entry.slot)))
  const open = $derived((tasks ?? []).filter((t) => !confirmed.has(`pick:${t.id}`)))
  const task = $derived(open.find((t) => t.id === current) ?? open[0])
  const serials = $derived(typed ?? task?.suggestedSerials.slice(0, qty || 0).join(' ') ?? '')
  const list = $derived(serialsIn(serials))
  const valid = $derived(
    !!task &&
      Number.isInteger(qty) &&
      qty >= 0 &&
      qty <= task.qty &&
      (!task.trackSerials || list.length === qty),
  )
  const orders = $derived(new Set(open.map((t) => t.orderId)).size)

  let shown = 0
  $effect(() => {
    if (task && task.id !== shown) {
      shown = task.id
      // Stay with this task when the list changes around it.
      current = task.id
      qty = task.qty
      typed = null
      checked = { bin: false, item: false }
    }
  })

  let card = $state<HTMLElement>()

  /** From the list below: the task opens in the card at the top, so the card has to come into view. */
  function choose(id: number) {
    current = id
    void tick().then(() => card?.scrollIntoView({ block: 'center' }))
  }

  function scanned(code: string) {
    note = ''
    const bin = open.find((t) => t.locationCode === code)
    const item = open.find((t) => t.gtin === code || t.sku === code)
    if (task && task.locationCode === code) checked.bin = true
    else if (task && (task.gtin === code || task.sku === code)) checked.item = true
    else if (bin) current = bin.id
    else if (item) current = item.id
    else note = m.m_scan_nothing({ code })
  }

  async function confirm() {
    if (!task || !valid || busy) return
    busy = true
    const saved = await sync.queue({
      method: 'POST',
      path: `/api/picks/${task.id}/confirm`,
      body: { qty, serials: task.trackSerials ? list : undefined },
      label: m.m_pick_label({ qty, sku: task.sku, bin: task.locationCode }),
      scope,
      slot: `pick:${task.id}`,
    })
    busy = false
    note = !saved ? m.m_not_saved() : status.online ? m.m_sent() : m.m_saved_offline()
  }
</script>

<svelte:head><title>{m.m_pick()} · {m.the_system()}</title></svelte:head>

<OldList at={old} />
<h1 class="text-2xl font-semibold tracking-tight">{m.m_pick()}</h1>
{#if tasks}
  <p class="mt-1 text-sm text-muted-foreground" data-pick-count={open.length}>
    {m.m_pick_summary({ tasks: open.length, orders })}
  </p>
{/if}

<div class="mt-4"><Scanner onscan={scanned} label={m.m_pick_scan()} /></div>
{#if note}<p class="mt-3 rounded-lg bg-muted px-3 py-2 text-sm" role="status" data-pick-note>{note}</p>{/if}

{#if !tasks}
  {#if failed instanceof ApiError && failed.status === 403}
    <Empty title={m.err_forbidden()} text={m.workers_only()} />
  {:else if failed}
    <Empty tone="error" title={m.error_load()} text={m.m_need_network()} />
  {:else}
    <Skeleton class="mt-4 h-64 rounded-2xl" />
  {/if}
{:else if !task}
  <Empty tone="done" title={m.m_pick_none()} text={m.m_pick_none_hint()} />
{:else}
  {const expiry = $derived(task.expiresOn ? daysUntil(task.expiresOn) : null)}
  <section
    bind:this={card}
    class="mt-4 rounded-2xl border-2 border-primary/40 bg-card p-4 shadow-soft"
    data-pick-task={task.id}
    aria-labelledby="pick-title"
  >
    <div class="flex items-center justify-between gap-3 text-[13px] text-muted-foreground">
      <span class="num">{task.orderNumber} · #{task.seq}</span>
      {#if task.trackSerials}<Badge tone="info">{m.tracks_serials()}</Badge>{/if}
    </div>
    <p
      class={cn(
        'num mt-2 flex items-center gap-2 text-3xl font-semibold tracking-tight',
        checked.bin && 'text-success',
      )}
    >
      {#if checked.bin}<CircleCheck class="size-7" />{:else}<MapPin class="size-7 text-primary" />{/if}
      {task.locationCode}
    </p>
    <h2 id="pick-title" class={cn('mt-3 text-lg font-semibold', checked.item && 'text-success')}>
      {#if checked.item}<CircleCheck class="me-1 inline size-5" />{/if}{nameOf(task)}
    </h2>
    <p class="num text-sm text-muted-foreground">{task.sku}{task.gtin ? ` · ${task.gtin}` : ''}</p>
    {#if task.lotCode}
      <p class="mt-2 text-sm">
        {m.col_lot()}: <bdi class="num font-medium">{task.lotCode}</bdi>
        {#if task.expiresOn && expiry !== null}·
          <bdi class={expiry <= 30 ? 'text-danger' : ''}>{day(task.expiresOn, l)}</bdi>{/if}
      </p>
    {/if}
    <Refused {scope} slot="pick:{task.id}" />

    <div class="mt-4 flex items-center justify-center gap-3">
      <Button
        variant="secondary"
        size="icon"
        class="size-14"
        aria-label={m.less()}
        onclick={() => (qty = Math.max(0, (qty || 0) - 1))}
      >
        <Minus />
      </Button>
      <label class="text-center">
        <span class="sr-only">{m.col_qty()}</span>
        <input
          class="input num h-14 w-28 text-center text-2xl font-semibold"
          type="number"
          min="0"
          max={task.qty}
          bind:value={qty}
          inputmode="numeric"
          data-pick-qty
        />
        <span class="mt-1 block text-[13px] text-muted-foreground">
          {m.of_qty({ qty: number(task.qty, l) })}
        </span>
      </label>
      <Button
        variant="secondary"
        size="icon"
        class="size-14"
        aria-label={m.more()}
        onclick={() => (qty = Math.min(task.qty, (qty || 0) + 1))}
      >
        <Plus />
      </Button>
    </div>
    {#if task.trackSerials}
      <label class="field mt-4">
        <span>{m.serials_hint({ qty: qty || 0 })}</span>
        <textarea
          class="input num"
          rows="2"
          bind:value={() => serials, (value) => (typed = value)}
          data-pick-serials></textarea>
      </label>
    {/if}
    {#if qty !== null && qty < task.qty}<p
        class="mt-3 text-center text-sm text-accent-foreground dark:text-warning"
      >
        {m.m_short_pick()}
      </p>{/if}
    {#if session.can('admin', 'manager', 'staff')}
      <Button
        size="lg"
        class="mt-4 h-14 w-full text-base"
        disabled={!valid || busy}
        onclick={confirm}
        data-pick-confirm
      >
        <Check />{m.pick_confirm()}
      </Button>
    {/if}
  </section>

  {#if open.length > 1}
    <h2 class="mt-6 mb-2 text-sm font-semibold text-muted-foreground">{m.m_next()}</h2>
    <ul class="divide-y rounded-2xl border bg-card">
      {#each open.filter((t) => t.id !== task.id).slice(0, 12) as t (t.id)}
        <li>
          <button
            type="button"
            class="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-2 text-start"
            onclick={() => choose(t.id)}
            data-pick-next={t.id}
          >
            <span class="min-w-0">
              <span class="num block font-medium">{t.locationCode}</span>
              <span class="block truncate text-[13px] text-muted-foreground">
                {nameOf(t)}
              </span>
            </span>
            <span class="flex shrink-0 items-center gap-2">
              {#if sync.refused(scope, `pick:${t.id}`)}<Badge tone="danger">
                  {m.sync_entry_failed()}
                </Badge>{/if}
              <span class="num font-semibold">{number(t.qty, l)}</span>
            </span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
{/if}
