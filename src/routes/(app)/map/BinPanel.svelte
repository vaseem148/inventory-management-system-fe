<script lang="ts">
  import { untrack } from 'svelte'
  import Ban from '@lucide/svelte/icons/ban'
  import LockOpen from '@lucide/svelte/icons/lock-open'
  import Dialog from '$lib/components/ui/Dialog.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Badge from '$lib/components/ui/Badge.svelte'
  import Empty from '$lib/components/ui/Empty.svelte'
  import Skeleton from '$lib/components/ui/Skeleton.svelte'
  import StatusBadge from '$lib/components/StatusBadge.svelte'
  import { act } from '$lib/act'
  import { api, data, type Schemas } from '$lib/api/client'
  import { catalog } from '$lib/catalog.svelte'
  import { day, number } from '$lib/format'
  import { href, joined, locale, nameOf } from '$lib/i18n'
  import { storageLabel, unitsLabel, zoneLabel } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'
  import { session } from '$lib/session.svelte'

  /** What is in one bin, and blocking or opening it. */
  let { id, onclose }: { id: number; onclose: () => void } = $props()
  const l = locale()

  let open = $state(true)
  let bin = $state<Schemas['LocationDetail'] | null>(null)
  let failed = $state(false)
  let reason = $state('')
  let busy = $state(false)

  let asked = 0

  async function load(which: number) {
    // Clicking through bins quickly: only the last one may answer.
    const mine = ++asked
    failed = false
    if (bin?.id !== which) {
      bin = null
      reason = ''
    }
    try {
      const found = await data(api.GET('/api/locations/{id}', { params: { path: { id: which } } }))
      if (mine === asked) bin = found
    } catch {
      if (mine === asked) failed = true
    }
  }

  $effect(() => {
    open = true
    const which = id
    untrack(() => void load(which))
  })
  $effect(() => {
    if (!open) onclose()
  })

  async function block(blocked: boolean) {
    if (!bin) return
    busy = true
    const which = bin.id
    const done = await act(
      (key) =>
        data(
          api.POST('/api/locations/{id}/block', {
            params: { path: { id: which }, header: { 'Idempotency-Key': key } },
            body: { blocked, reason: reason.trim() || undefined },
          }),
        ),
      { success: blocked ? m.bin_blocked_done() : m.bin_opened_done() },
    )
    busy = false
    if (done) {
      reason = ''
      await load(which)
    }
  }
</script>

<Dialog
  bind:open
  side
  title={bin?.code ?? m.loading()}
  description={bin
    ? [catalog.warehouseName(bin.warehouseId, bin.warehouseName ?? ''), zoneLabel(bin.zoneName)]
        .filter(Boolean)
        .join(' · ')
    : undefined}
>
  {#if failed}
    <Empty tone="error" title={m.error_load()} />
  {:else if !bin}
    <div class="space-y-3">
      {#each Array(4) as _, i (i)}<Skeleton class="h-10" />{/each}
    </div>
  {:else}
    <div class="flex flex-wrap gap-2" data-bin-panel={bin.code}>
      {#if bin.storage}<Badge>{storageLabel(bin.storage)}</Badge>{/if}
      {#if bin.blocked}<Badge tone="danger" dot>{m.bin_blocked()}</Badge>{:else}<Badge tone="success" dot>
          {m.bin_open()}
        </Badge>{/if}
      {#if bin.pickSeq !== null}<Badge>{m.pick_seq({ n: bin.pickSeq })}</Badge>{/if}
    </div>
    <dl class="mt-4 grid grid-cols-3 gap-3 text-sm">
      <div class="rounded-lg bg-muted/60 p-3">
        <dt class="text-[13px] text-muted-foreground">{m.col_on_hand()}</dt>
        <dd class="num text-lg font-semibold">
          {number(
            bin.contents.reduce((s, c) => s + c.onHand, 0),
            l,
          )}
        </dd>
      </div>
      <div class="rounded-lg bg-muted/60 p-3">
        <dt class="text-[13px] text-muted-foreground">{m.capacity()}</dt>
        <dd class="num text-lg font-semibold">{bin.capacity === null ? '—' : number(bin.capacity, l)}</dd>
      </div>
      <div class="rounded-lg bg-muted/60 p-3">
        <dt class="text-[13px] text-muted-foreground">{m.col_items()}</dt>
        <dd class="num text-lg font-semibold">
          {number(new Set(bin.contents.map((c) => c.itemId)).size, l)}
        </dd>
      </div>
    </dl>

    <h3 class="mt-6 mb-2 text-sm font-semibold">{m.bin_contents()}</h3>
    {#if bin.contents.length === 0}
      <p class="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{m.bin_empty()}</p>
    {:else}
      <ul class="divide-y rounded-lg border">
        {#each bin.contents as c (`${c.itemId}-${c.lotId}`)}
          <li class="flex items-start justify-between gap-3 px-3 text-sm">
            <a class="group min-w-0 py-2.5" href={href(`/items/${c.itemId}`)}>
              <span class="link block truncate group-hover:underline">{nameOf(c)}</span>
              <span class="num block text-[13px] text-muted-foreground">
                {joined([c.sku, c.lotCode, c.expiresOn && day(c.expiresOn, l)])}
              </span>
              {#if c.lotStatus && c.lotStatus !== 'available'}<span class="mt-1 inline-block">
                  <StatusBadge kind="lot" status={c.lotStatus} />
                </span>{/if}
            </a>
            <span class="num shrink-0 py-2.5 text-end">
              <span class="block font-medium">{number(c.onHand, l)} {unitsLabel(c.uom, c.onHand)}</span>
              {#if c.reserved}<span class="block text-[13px] text-muted-foreground">
                  {m.reserved_n({ qty: number(c.reserved, l) })}
                </span>{/if}
            </span>
          </li>
        {/each}
      </ul>
    {/if}

    {#if session.can('admin', 'manager')}
      <div class="mt-6 rounded-lg border p-4">
        <h3 class="text-sm font-semibold">{bin.blocked ? m.bin_open_title() : m.bin_block_title()}</h3>
        <p class="mt-1 text-[13px] text-muted-foreground">
          {bin.blocked ? m.bin_open_hint() : m.bin_block_hint()}
        </p>
        <label class="field mt-3">
          <span>{m.reason()}</span>
          <input class="input" bind:value={reason} placeholder={m.bin_reason_placeholder()} />
        </label>
        <div class="mt-3 flex justify-end">
          {#if bin.blocked}
            <Button variant="secondary" disabled={busy} onclick={() => block(false)} data-bin-toggle>
              <LockOpen />{m.bin_open_action()}
            </Button>
          {:else}
            <Button variant="danger" disabled={busy} onclick={() => block(true)} data-bin-toggle>
              <Ban />{m.bin_block_action()}
            </Button>
          {/if}
        </div>
      </div>
    {/if}
  {/if}
</Dialog>
