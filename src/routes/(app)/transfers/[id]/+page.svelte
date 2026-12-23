<script lang="ts">
  import ArrowRight from '@lucide/svelte/icons/arrow-right'
  import Ban from '@lucide/svelte/icons/ban'
  import PackageCheck from '@lucide/svelte/icons/package-check'
  import Truck from '@lucide/svelte/icons/truck'
  import PageHeader from '$lib/components/PageHeader.svelte'
  import StatusBadge from '$lib/components/StatusBadge.svelte'
  import Await from '$lib/components/ui/Await.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Card from '$lib/components/ui/Card.svelte'
  import Skeleton from '$lib/components/ui/Skeleton.svelte'
  import { ask } from '$lib/ask.svelte'
  import { act } from '$lib/act'
  import { api, data as get, type Schemas } from '$lib/api/client'
  import { catalog } from '$lib/catalog.svelte'
  import { money, number, when } from '$lib/format'
  import { href, joined, locale, nameOf } from '$lib/i18n'
  import { putawayWhy, unitsLabel } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'
  import { serialsIn } from '$lib/serials'
  import { session } from '$lib/session.svelte'

  let { data } = $props()
  const l = locale()
  let busy = $state(false)
  /** The serial numbers that were loaded, per line, once somebody changed the suggestion. */
  let loaded = $state<Record<number, string>>({})
  /** The place per line, once somebody chose another than the first suggestion. */
  let places = $state<Record<number, string>>({})

  type Line = Schemas['TransferLine']
  const serialsOf = (line: Line) => loaded[line.id] ?? line.suggestedSerials.join(' ')
  /** At least one number and not more than the line asks for: only what is named leaves. */
  const named = (line: Line) => {
    const count = serialsIn(serialsOf(line)).length
    return count > 0 && count <= line.qty
  }
  const placeOf = (line: Line, dock: number | null) =>
    places[line.id] ?? String(line.putaway[0]?.id ?? dock ?? '')

  async function run(
    step: 'ship' | 'receive' | 'cancel',
    t: Schemas['Transfer'] & { dock: number | null },
    success: string,
  ) {
    if (step === 'cancel' && !(await ask({ title: m.tr_cancel_confirm(), action: m.cancel_order() }))) return
    busy = true
    const id = data.id
    await act(
      (key) => {
        const params = { path: { id }, header: { 'Idempotency-Key': key } }
        if (step === 'ship') {
          const lines = t.lines
            .filter((line) => line.trackSerials)
            .map((line) => ({ lineId: line.id, serials: serialsIn(serialsOf(line)) }))
          return get(api.POST('/api/transfers/{id}/ship', { params, body: lines.length ? { lines } : {} }))
        }
        if (step === 'receive') {
          const lines = t.lines
            .map((line) => ({ lineId: line.id, locationId: Number(placeOf(line, t.dock)) }))
            .filter((line) => line.locationId > 0)
          return get(api.POST('/api/transfers/{id}/receive', { params, body: { lines } }))
        }
        return get(api.POST('/api/transfers/{id}/cancel', { params }))
      },
      { success },
    )
    busy = false
  }
</script>

<Await promise={data.transfer} of={data.id}>
  {#snippet loading()}<Skeleton class="mb-6 h-16 w-1/2" /><Skeleton class="h-80 rounded-xl" />{/snippet}
  {#snippet children(t)}
    {const worker = $derived(session.can('admin', 'manager', 'staff'))}
    {const byUnit = $derived(worker && t.status === 'draft' ? t.lines.filter((x) => x.trackSerials) : [])}
    {const arriving = $derived(worker && t.status === 'in_transit')}
    <PageHeader
      title={t.number}
      description={m.tr_desc({
        from: catalog.warehouseName(t.fromWarehouseId, t.fromName),
        to: catalog.warehouseName(t.toWarehouseId, t.toName),
      })}
    >
      {#snippet eyebrow()}
        <a href={href('/transfers')} class="link">{m.nav_transfers()}</a>
        <span aria-hidden="true">/</span>
        <StatusBadge kind="transfer" status={t.status} />
      {/snippet}
      {#snippet actions()}
        {#if session.can('admin', 'manager') && t.status === 'draft'}
          <Button variant="ghost" disabled={busy} onclick={() => run('cancel', t, m.tr_cancelled_done())}>
            <Ban />{m.cancel_order()}
          </Button>
        {/if}
        {#if worker && t.status === 'draft'}
          <Button
            disabled={busy || !byUnit.every(named)}
            onclick={() => run('ship', t, m.tr_shipped_done({ number: t.number }))}
            data-transfer-ship
          >
            <Truck />{m.tr_ship()}
          </Button>
        {/if}
        {#if worker && t.status === 'in_transit'}
          <Button
            disabled={busy}
            onclick={() => run('receive', t, m.tr_received_done({ number: t.number }))}
            data-transfer-receive
          >
            <PackageCheck />{m.tr_receive()}
          </Button>
        {/if}
      {/snippet}
    </PageHeader>

    {#if byUnit.length}
      <Card class="mb-4" title={m.tr_load_title()} description={m.tr_load_hint()}>
        <div class="grid gap-4 md:grid-cols-2" data-transfer-serials>
          {#each byUnit as line (line.id)}
            <label class="field">
              <span>{nameOf(line)}</span>
              <textarea
                class="input num"
                rows="3"
                bind:value={() => serialsOf(line), (value) => (loaded[line.id] = value)}
                aria-invalid={!named(line)}></textarea>
              <span class="text-[13px] font-normal {named(line) ? 'text-muted-foreground' : 'text-danger'}">
                {m.serials_count({
                  given: number(serialsIn(serialsOf(line)).length, l),
                  qty: number(line.qty, l),
                })}
              </span>
            </label>
          {/each}
        </div>
      </Card>
    {/if}

    <div class="grid gap-4 xl:grid-cols-3">
      <Card class="xl:col-span-2" title={m.col_lines()} padded={false}>
        <div class="scroll-thin overflow-x-auto">
          <!-- On a phone the place stands under its line instead of beyond the edge. -->
          <table class="table">
            <thead class={arriving ? 'max-sm:hidden' : undefined}>
              <tr>
                <th>{m.col_item()}</th>
                <th class="text-end">{m.col_qty()}</th>
                <th class="text-end">{m.col_shipped()}</th>
                {#if arriving}<th>{m.putaway_to()}</th>{:else}<th class="text-end">
                    {m.col_received()}
                  </th>{/if}
              </tr>
            </thead>
            <tbody>
              {#each t.lines as line (line.id)}
                <tr
                  class={arriving
                    ? 'max-sm:grid max-sm:grid-cols-[1fr_auto] max-sm:[&>td:not(:last-child)]:border-b-0'
                    : undefined}
                >
                  <td>
                    <a class="link" href={href(`/items/${line.itemId}`)}>{nameOf(line)}</a><span
                      class="num block text-[13px] text-muted-foreground"
                    >
                      {line.sku}
                    </span>
                  </td>
                  <td class="num text-end">
                    {number(line.qty, l)}
                    <span class="text-muted-foreground">{unitsLabel(line.uom, line.qty)}</span>
                  </td>
                  <td class="num text-end {arriving ? 'max-sm:hidden' : ''}">{number(line.qtyShipped, l)}</td>
                  {#if arriving}
                    <td class="min-w-56 max-sm:col-span-2 max-sm:ps-5 max-sm:pt-0">
                      <select
                        class="input md:h-9"
                        bind:value={() => placeOf(line, t.dock), (value) => (places[line.id] = value)}
                        aria-label="{m.putaway_to()}: {nameOf(line)}"
                        data-transfer-bin
                      >
                        {#each line.putaway as bin (bin.id)}
                          <option value={String(bin.id)}>{bin.code} · {putawayWhy(bin.why)}</option>
                        {/each}
                        {#if t.dock}<option value={String(t.dock)}>{m.putaway_dock()}</option>{/if}
                      </select>
                    </td>
                  {:else}
                    <td class="num text-end">{number(line.qtyReceived, l)}</td>
                  {/if}
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title={m.details()}>
        <p class="flex items-center gap-2 text-lg font-semibold">
          {t.fromCode}<ArrowRight
            class="size-5 text-muted-foreground rtl:rotate-180"
            aria-label={m.to()}
          />{t.toCode}
        </p>
        <dl class="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt class="text-muted-foreground">{m.created()}</dt>
          <dd class="num text-end">{when(t.createdAt, l)}</dd>
          <dt class="text-muted-foreground">{m.tr_shipped_at()}</dt>
          <dd class="num text-end">{t.shippedAt ? when(t.shippedAt, l) : '—'}</dd>
          <dt class="text-muted-foreground">{m.tr_received_at()}</dt>
          <dd class="num text-end">{t.receivedAt ? when(t.receivedAt, l) : '—'}</dd>
          <dt class="text-muted-foreground">{m.col_value()}</dt>
          <dd class="num text-end">{t.shippedAt ? money(t.valueFils, l) : '—'}</dd>
        </dl>
        {#if t.note}<p class="mt-4 rounded-lg bg-muted/60 p-3 text-sm" dir="auto">{t.note}</p>{/if}
        {#if t.onRoad.length}
          <h3 class="mt-5 mb-2 text-sm font-semibold" data-transfer-load>
            {t.status === 'in_transit' ? m.tr_on_road() : m.tr_carried()}
          </h3>
          <ul class="divide-y rounded-lg border text-sm">
            {#each t.onRoad as r, i (`${r.itemId}-${r.lotId ?? i}`)}
              {const line = $derived(t.lines.find((x) => x.itemId === r.itemId))}
              <li class="flex items-center justify-between gap-3 px-3 py-2">
                <span class="min-w-0">
                  <span class="block">{line ? nameOf(line) : r.itemId}</span>
                  {#if r.lotCode || r.serials.length}
                    <span class="num block text-[13px] break-words text-muted-foreground">
                      {joined([r.lotCode, r.serials.join(', ')])}
                    </span>
                  {/if}
                </span>
                <span class="num shrink-0 font-medium">{number(r.qty, l)}</span>
              </li>
            {/each}
          </ul>
        {/if}
        {#if t.arrived.length}
          <h3 class="mt-5 mb-2 text-sm font-semibold">{m.tr_arrived()}</h3>
          <ul class="scroll-thin max-h-96 divide-y overflow-y-auto rounded-lg border text-sm" data-arrived>
            {#each t.arrived as r (`${r.itemId}-${r.lotId}-${r.locationId}`)}
              {const line = $derived(t.lines.find((x) => x.itemId === r.itemId))}
              <li class="flex items-center justify-between gap-3 px-3 py-2">
                <span class="min-w-0">
                  <span class="num block font-medium">{r.locationCode}</span>
                  <span class="block truncate text-[13px] text-muted-foreground">
                    {joined([line ? nameOf(line) : String(r.itemId), r.lotCode])}
                  </span>
                </span>
                <span class="num shrink-0 font-medium">{number(r.qty, l)}</span>
              </li>
            {/each}
          </ul>
        {/if}
      </Card>
    </div>
  {/snippet}
</Await>
