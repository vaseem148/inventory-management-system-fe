<script lang="ts">
  import Ban from '@lucide/svelte/icons/ban'
  import Check from '@lucide/svelte/icons/check'
  import EyeOff from '@lucide/svelte/icons/eye-off'
  import Send from '@lucide/svelte/icons/send'
  import X from '@lucide/svelte/icons/x'
  import PageHeader from '$lib/components/PageHeader.svelte'
  import StatusBadge from '$lib/components/StatusBadge.svelte'
  import Await from '$lib/components/ui/Await.svelte'
  import Badge from '$lib/components/ui/Badge.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Card from '$lib/components/ui/Card.svelte'
  import Skeleton from '$lib/components/ui/Skeleton.svelte'
  import ApproveSerials from './ApproveSerials.svelte'
  import { toast } from 'svelte-sonner'
  import { act } from '$lib/act'
  import { ask } from '$lib/ask.svelte'
  import { api, data as get, type Schemas } from '$lib/api/client'
  import { catalog } from '$lib/catalog.svelte'
  import { day, money, number, percent, signed, when } from '$lib/format'
  import { href, locale, nameOf } from '$lib/i18n'
  import { countReason, waitReason } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'
  import { session } from '$lib/session.svelte'

  let { data } = $props()
  const l = locale()
  let typed = $state<Record<number, number | null | undefined>>({})
  /** When each number was typed: it is compared with the books of that moment, not of the moment it is saved. */
  let typedAt: Record<number, string> = {}
  let naming = $state<Schemas['CountLine'] | null>(null)
  let busy = $state(false)

  const worker = $derived(session.can('admin', 'manager', 'staff'))
  const manager = $derived(session.can('admin', 'manager'))
  /** Nobody approves their own count, an admin neither (the API says the same). They may take it back. */
  const mine = (countedBy: number | null) => countedBy !== null && countedBy === session.user?.id

  async function record(lineId: number) {
    const value = typed[lineId]
    if (value === undefined || value === null) return
    busy = true
    const id = data.id
    const done = await act(
      (key) =>
        get(
          api.POST('/api/counts/{id}/entries', {
            params: { path: { id }, header: { 'Idempotency-Key': key } },
            body: { lineId, countedQty: value, countedAt: typedAt[lineId] },
          }),
        ),
      { success: m.count_saved() },
    )
    busy = false
    if (done) delete typed[lineId]
  }

  const unsaved = $derived(Object.values(typed).some((value) => value !== null && value !== undefined))

  async function submit() {
    if (unsaved) return void toast.error(m.err_unsaved_counts())
    busy = true
    const id = data.id
    await act(
      (key) =>
        get(
          api.POST('/api/counts/{id}/submit', {
            params: { path: { id }, header: { 'Idempotency-Key': key } },
          }),
        ),
      { success: m.count_submitted() },
    )
    busy = false
  }

  async function cancel() {
    const sure = await ask({
      title: m.count_cancel_confirm(),
      text: m.count_cancel_text(),
      action: m.count_cancel(),
    })
    if (!sure) return
    busy = true
    const id = data.id
    await act(
      (key) =>
        get(
          api.POST('/api/counts/{id}/cancel', {
            params: { path: { id }, header: { 'Idempotency-Key': key } },
          }),
        ),
      { success: m.count_cancelled_done() },
    )
    busy = false
  }

  /** Approving an item with serial numbers takes the numbers that are there; a dialog asks for them. */
  const approve = (line: Schemas['CountLine']) =>
    line.trackSerials ? (naming = line) : decide(line.id, true)

  async function decide(line: number, approve: boolean, serials?: string[]) {
    busy = true
    const id = data.id
    const done = await act(
      (key) =>
        get(
          api.POST('/api/counts/{id}/lines/{line}/decision', {
            params: { path: { id, line }, header: { 'Idempotency-Key': key } },
            body: { approve, serials },
          }),
        ),
      { success: approve ? m.variance_approved() : m.variance_rejected() },
    )
    busy = false
    if (done) naming = null
  }
</script>

<Await promise={data.count} of={data.id}>
  {#snippet loading()}<Skeleton class="mb-6 h-16 w-1/2" /><Skeleton class="h-96 rounded-xl" />{/snippet}
  {#snippet children(c)}
    {const counted = $derived(c.lines.filter((x) => x.countedQty !== null).length)}
    {const hide = $derived(c.blind && c.status === 'open')}
    {const pending = $derived(c.lines.filter((x) => x.status === 'approval'))}
    <PageHeader
      title={c.number}
      description={m.cc_desc({
        warehouse: catalog.warehouseName(c.warehouseId, c.warehouseName),
        reason: countReason(c.reason),
      })}
    >
      {#snippet eyebrow()}
        <a href={href('/counts')} class="link">{m.nav_counts()}</a>
        <span aria-hidden="true">/</span>
        <StatusBadge kind="count" status={c.status} />
        {#if c.blind}<Badge><EyeOff class="size-3.5" />{m.blind()}</Badge>{/if}
      {/snippet}
      {#snippet actions()}
        {#if manager && c.status === 'open'}
          <Button variant="ghost" disabled={busy} onclick={cancel} data-count-cancel>
            <Ban />{m.count_cancel()}
          </Button>
        {/if}
        {#if worker && c.status === 'open'}
          <Button disabled={busy || counted === 0} onclick={submit} data-count-submit>
            <Send />{m.count_submit({ counted, total: c.lines.length })}
          </Button>
        {/if}
      {/snippet}
    </PageHeader>

    <div class="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
      <div class="rounded-xl border bg-card p-4 shadow-soft">
        <p class="text-[13px] text-muted-foreground">{m.counted()}</p>
        <p class="num text-2xl font-semibold">
          <bdi dir="ltr">{number(counted, l)} / {number(c.lines.length, l)}</bdi>
        </p>
      </div>
      <div class="rounded-xl border bg-card p-4 shadow-soft">
        <p class="text-[13px] text-muted-foreground">{m.to_approve()}</p>
        <p class="num text-2xl font-semibold">{number(pending.length, l)}</p>
      </div>
      <div class="rounded-xl border bg-card p-4 shadow-soft max-sm:col-span-2">
        <p class="text-[13px] text-muted-foreground">{m.approval_rule()}</p>
        <p class="text-sm">
          {m.approval_rule_text({
            percent: percent(c.approvalPercent / 100, l, 0),
            value: money(c.approvalValueFils, l),
          })}
        </p>
      </div>
    </div>

    <Card
      title={m.count_lines()}
      description={hide ? m.count_blind_hint() : m.count_lines_hint()}
      padded={false}
    >
      <div class="scroll-thin overflow-x-auto">
        <table class="table" data-count-lines>
          <thead>
            <tr>
              <th>{m.col_location()}</th>
              <th>{m.col_item()}</th>
              <th class="max-md:hidden">{m.col_lot()}</th>
              {#if !hide}<th class="text-end">{m.system_qty()}</th>{/if}
              <th class="text-end">{m.counted_qty()}</th>
              {#if !hide}<th class="text-end">{m.variance()}</th>{/if}
              <th>{m.col_status()}</th>
              <th><span class="sr-only">{m.actions()}</span></th>
            </tr>
          </thead>
          <tbody>
            {#each c.lines as line (line.id)}
              <tr data-count-line={line.id}>
                <td class="num font-medium whitespace-nowrap">{line.locationCode}</td>
                <td>
                  <a class="link" href={href(`/items/${line.itemId}`)}>{nameOf(line)}</a>
                  <span class="num block text-[13px] text-muted-foreground">
                    {line.sku}{line.abc ? ` · ${line.abc}` : ''}
                  </span>
                </td>
                <td class="num max-md:hidden">
                  {line.lotCode ?? '—'}
                  {#if line.expiresOn}
                    <span class="block text-[13px] text-muted-foreground">{day(line.expiresOn, l)}</span>
                  {/if}
                </td>
                {#if !hide}<td class="num text-end">
                    {line.systemQty === null ? '—' : number(line.systemQty, l)}
                  </td>{/if}
                <td class="num text-end">
                  {#if worker && c.status === 'open'}
                    <form
                      class="flex items-center justify-end gap-2"
                      onsubmit={(e) => (e.preventDefault(), record(line.id))}
                    >
                      <input
                        class="input num w-24 text-end md:h-9"
                        type="number"
                        min="0"
                        max="1000000"
                        inputmode="numeric"
                        placeholder={line.countedQty === null ? '' : String(line.countedQty)}
                        bind:value={typed[line.id]}
                        oninput={() => (typedAt[line.id] = new Date().toISOString())}
                        aria-label={m.counted_qty_for({ item: line.sku, bin: line.locationCode })}
                      />
                      <Button
                        size="sm"
                        variant="secondary"
                        type="submit"
                        disabled={busy || typed[line.id] == null}
                      >
                        {m.save()}
                      </Button>
                    </form>
                  {:else}
                    {line.countedQty === null ? '—' : number(line.countedQty, l)}
                  {/if}
                </td>
                {#if !hide}
                  <td class="num text-end">
                    {#if line.variance !== null}
                      <span
                        class={line.variance < 0
                          ? 'text-danger'
                          : line.variance > 0
                            ? 'text-success'
                            : 'text-muted-foreground'}
                      >
                        {signed(line.variance, l)}
                      </span>
                      {#if line.varianceValueFils}<span class="block text-[13px] text-muted-foreground">
                          {money(line.varianceValueFils, l)}
                        </span>{/if}
                    {:else}—{/if}
                  </td>
                {/if}
                <td>
                  <StatusBadge kind="line" status={line.status} />
                  {#if line.countedByName}<span class="block text-[13px] text-muted-foreground">
                      {line.countedByName}
                    </span>{/if}
                  {#if line.status === 'approval' && line.waitReason}<span
                      class="block text-[13px] text-accent-foreground dark:text-warning"
                      data-wait-reason={line.waitReason}
                    >
                      {waitReason(line.waitReason)}
                    </span>{/if}
                </td>
                <td class="text-end">
                  {#if manager && line.status === 'approval'}
                    {const own = $derived(mine(line.countedBy))}
                    {#if own}<p class="mb-1 text-[13px] text-muted-foreground" data-own-count={line.id}>
                        {m.own_count()}
                      </p>{/if}
                    <div class="flex justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onclick={() => decide(line.id, false)}
                        data-reject={line.id}
                      >
                        <X />{m.reject()}
                      </Button>
                      {#if !own}
                        <Button
                          size="sm"
                          disabled={busy}
                          onclick={() => approve(line)}
                          data-approve={line.id}
                        >
                          <Check />{m.approve()}
                        </Button>
                      {/if}
                    </div>
                  {:else if line.decidedByName}
                    <span class="text-[13px] text-muted-foreground">{line.decidedByName}</span>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </Card>
    <p class="mt-3 text-[13px] text-muted-foreground">
      {m.created()}: {when(c.createdAt, l)}{c.submittedAt
        ? ` · ${m.submitted()}: ${when(c.submittedAt, l)}`
        : ''}{c.closedAt ? ` · ${m.closed_at()}: ${when(c.closedAt, l)}` : ''}
    </p>
  {/snippet}
</Await>
{#if naming}
  {const line = $derived(naming)}
  <ApproveSerials
    {line}
    {busy}
    onapprove={(serials) => void decide(line.id, true, serials)}
    onclose={() => (naming = null)}
  />
{/if}
