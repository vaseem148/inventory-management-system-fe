<script lang="ts">
  import { Popover } from 'bits-ui'
  import FileText from '@lucide/svelte/icons/file-text'
  import Info from '@lucide/svelte/icons/info'
  import Sparkles from '@lucide/svelte/icons/sparkles'
  import Truck from '@lucide/svelte/icons/truck'
  import PageHeader from '$lib/components/PageHeader.svelte'
  import Await from '$lib/components/ui/Await.svelte'
  import Badge from '$lib/components/ui/Badge.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Empty from '$lib/components/ui/Empty.svelte'
  import Skeleton from '$lib/components/ui/Skeleton.svelte'
  import { act } from '$lib/act'
  import { api, data as get, type Schemas } from '$lib/api/client'
  import { catalog } from '$lib/catalog.svelte'
  import { money, number, percent, when } from '$lib/format'
  import { href, locale, nameOf } from '$lib/i18n'
  import { modelLabel, unitsLabel } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'
  import { session } from '$lib/session.svelte'
  import { canDraft, draftOf, keyOf, whyLines } from '$lib/replenishment'
  import { cn } from '$lib/utils'

  type Group = Schemas['SuggestionGroup']

  let { data } = $props()
  const l = locale()
  let chosen = $state<Record<string, boolean>>({})
  let busy = $state(false)
  let made = $state<{ number: string; to: string }[]>([])

  const manager = $derived(session.can('admin', 'manager'))
  /** What the error of the model says; above 100% that needs a word more. */
  const errorText = (wape: number) =>
    [m.model_error({ percent: percent(wape, l, 0) }), wape > 1 && m.model_error_high()]
      .filter(Boolean)
      .join(' ')

  async function draft(groups: Group[]) {
    const orders = groups.filter(canDraft).map(draftOf)
    if (orders.length === 0) return
    busy = true
    const result = await act(
      (key) =>
        get(
          api.POST('/api/replenishment/drafts', {
            params: { header: { 'Idempotency-Key': key } },
            body: { orders },
          }),
        ),
      {
        success: ({ purchaseOrders, transfers }) =>
          m.drafts_done({ count: purchaseOrders.length + transfers.length }),
      },
    )
    busy = false
    if (result) {
      made = [
        ...result.purchaseOrders.map((po) => ({ number: po.number, to: `/purchase-orders/${po.id}` })),
        ...result.transfers.map((t) => ({ number: t.number, to: `/transfers/${t.id}` })),
      ]
      chosen = {}
    }
  }
</script>

<PageHeader title={m.nav_replenishment()} description={m.repl_hint()} />

<Await promise={data.plan}>
  {#snippet loading()}
    <div class="grid gap-4">
      {#each Array(3) as _, i (i)}<Skeleton class="h-64 rounded-xl" />{/each}
    </div>
  {/snippet}
  {#snippet children(plan)}
    {const drafting = $derived(plan.groups.filter((g) => canDraft(g) && chosen[keyOf(g)]))}
    {const lineCount = $derived(plan.groups.reduce((s, g) => s + g.lines.length, 0))}
    {const total = $derived(plan.groups.reduce((sum, g) => sum + g.totalFils, 0))}
    {const transfers = $derived(plan.groups.filter((g) => g.kind === 'transfer').length)}
    {const suppliers = $derived(plan.groups.length - transfers)}
    <div
      class="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4 shadow-soft"
    >
      <div class="text-sm">
        <p class="font-medium">
          {[
            suppliers && m.repl_groups({ groups: suppliers, n: number(suppliers, l) }),
            transfers && m.repl_transfers({ transfers, n: number(transfers, l) }),
            m.repl_lines({ lines: lineCount, n: number(lineCount, l) }),
            total && m.repl_total({ total: money(total, l) }),
          ]
            .filter(Boolean)
            .join(l === 'ar' ? '، ' : ', ')}
        </p>
        {#if plan.run?.finishedAt}
          <p class="text-muted-foreground">{m.repl_run({ when: when(plan.run.finishedAt, l) })}</p>
        {/if}
        {#if plan.drafted.length}
          <p>
            <a class="link" href={href('/purchase-orders?status=draft')} data-repl-drafted>
              {m.repl_drafted({ count: plan.drafted.length, n: number(plan.drafted.length, l) })}
            </a>
          </p>
        {/if}
      </div>
      {#if manager && plan.groups.length}
        <div class="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            disabled={busy || drafting.length === 0}
            onclick={() => draft(drafting)}
            data-draft-picked
          >
            <FileText />{m.draft_picked({ count: drafting.length })}
          </Button>
          <Button disabled={busy} onclick={() => draft(plan.groups)} data-draft-all>
            <Sparkles />{m.draft_all()}
          </Button>
        </div>
      {/if}
    </div>

    {#if made.length}
      <div
        class="mb-4 rounded-xl border border-success/30 bg-success-soft p-4 text-sm"
        role="status"
        data-drafted
      >
        <p class="font-medium">{m.drafts_done({ count: made.length })}</p>
        <ul class="mt-2 flex flex-wrap gap-2">
          {#each made as document (document.to)}<li>
              <a class="num link" href={href(document.to)}>{document.number}</a>
            </li>{/each}
        </ul>
      </div>
    {/if}

    {#if plan.groups.length === 0}
      <div class="rounded-xl border bg-card">
        <Empty tone="done" title={m.repl_none()} text={m.repl_none_hint()} />
      </div>
    {:else}
      <div class="grid gap-4" data-repl-groups>
        {#each plan.groups as g (keyOf(g))}
          {const transfer = $derived(g.kind === 'transfer')}
          <section
            class="overflow-hidden rounded-xl border bg-card shadow-soft"
            data-group={transfer ? g.fromWarehouseCode : g.supplierCode}
            data-kind={g.kind}
          >
            <header class="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
              <label class="flex min-h-11 items-center gap-3">
                {#if manager && canDraft(g)}
                  <input
                    type="checkbox"
                    class="size-4 accent-[var(--color-primary)]"
                    bind:checked={chosen[keyOf(g)]}
                  />
                {/if}
                <span>
                  <span class="block font-semibold">
                    {#if transfer}
                      <Truck class="me-1 inline size-4 text-primary rtl:-scale-x-100" aria-hidden="true" />
                      {m.repl_transfer_from({
                        warehouse: catalog.warehouseName(g.fromWarehouseId, g.fromWarehouseName),
                      })}
                    {:else if g.supplierId === null}
                      {m.no_supplier()}
                    {:else}
                      {catalog.supplierName(g.supplierId, g.supplierName)}
                    {/if}
                  </span>
                  <span class="block text-[13px] text-muted-foreground">
                    {m.for_warehouse({ warehouse: catalog.warehouseName(g.warehouseId, g.warehouseName) })} · {m.lines_n(
                      { count: g.lines.length, n: number(g.lines.length, l) },
                    )}
                  </span>
                </span>
              </label>
              {#if !transfer}
                <div class={cn('text-sm sm:text-end', manager && canDraft(g) && 'max-sm:ps-7')}>
                  <p class="num font-semibold">{money(g.totalFils, l)}</p>
                  <p class="num text-[13px] text-muted-foreground">
                    {m.incl_vat({ vat: money(g.vatFils, l) })}
                  </p>
                </div>
              {/if}
            </header>
            <div class="scroll-thin overflow-x-auto">
              <table class="table">
                <thead>
                  <tr>
                    <th>{m.col_item()}</th>
                    <th class="text-end">{m.col_available()}</th>
                    <th class="text-end max-md:hidden">{m.on_order()}</th>
                    <th class="text-end">{m.reorder_point()}</th>
                    <th class="text-end max-lg:hidden">{m.col_cover()}</th>
                    <th class="max-xl:hidden">{m.fc_model()}</th>
                    <th class="text-end">{m.suggested()}</th>
                    <th class="text-end max-sm:hidden">
                      {transfer ? m.col_left_at({ code: g.fromWarehouseCode }) : m.col_value()}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {#each g.lines as line (line.itemId)}
                    <tr>
                      <td class="min-w-56">
                        <a class="link" href={href(`/items/${line.itemId}`)}>{nameOf(line)}</a>
                        <span class="num block text-[13px] text-muted-foreground">
                          {line.sku} · {line.abc}{line.xyz}{transfer
                            ? ''
                            : ` · ${m.moq_pack({ moq: line.moq, pack: line.packSize })}`}
                        </span>
                      </td>
                      <td class="num text-end">
                        <span class={line.available <= line.safetyStock ? 'font-semibold text-danger' : ''}>
                          {number(line.available, l)}
                        </span>
                      </td>
                      <td class="num text-end max-md:hidden">
                        {number(line.onOrder, l)}
                        {#if line.inTransit}<span
                            class="block text-[13px] whitespace-nowrap text-muted-foreground"
                          >
                            {m.coming_n({ qty: number(line.inTransit, l) })}
                          </span>{/if}
                      </td>
                      <td class="num text-end">{number(line.reorderPoint, l)}</td>
                      <td class="num text-end max-lg:hidden">
                        {line.daysOfCover === null
                          ? '—'
                          : m.days_n({ days: Math.round(line.daysOfCover), n: number(line.daysOfCover, l) })}
                      </td>
                      <td class="max-xl:hidden">
                        <span class="inline-flex items-center gap-1.5 text-muted-foreground">
                          {modelLabel(line.model)}{#if line.wape !== null}
                            <span aria-hidden="true">·</span>
                            <span
                              class={cn('num', line.wape > 1 && 'text-accent-foreground dark:text-warning')}
                              title={errorText(line.wape)}
                            >
                              <span class="sr-only">{m.fc_error()}</span>
                              {percent(line.wape, l, 0)}
                            </span>{/if}
                        </span>
                      </td>
                      <td class="text-end">
                        <span class="num font-semibold">{number(line.qty, l)}</span>
                        <span class="text-muted-foreground">{unitsLabel(line.uom, line.qty)}</span>
                        <Popover.Root>
                          <Popover.Trigger
                            class="inline-flex size-8 items-center justify-center rounded-full align-middle text-muted-foreground hover:bg-muted hover:text-foreground max-md:size-11"
                            aria-label={m.why()}
                            data-why={line.sku}
                          >
                            <Info class="size-4" />
                          </Popover.Trigger>
                          <Popover.Portal>
                            <Popover.Content
                              side="top"
                              align="end"
                              sideOffset={4}
                              collisionPadding={12}
                              class="z-40 w-72 rounded-lg border bg-popover p-3 text-start text-[13px] text-foreground shadow-xl outline-none"
                            >
                              <span class="grid gap-1.5" data-why-text>
                                {#each whyLines(line, g.fromWarehouseCode, l) as sentence (sentence)}
                                  <span class="block">{sentence}</span>
                                {/each}
                                {#if line.wape !== null}
                                  <span class="block text-muted-foreground">{errorText(line.wape)}</span>
                                {/if}
                              </span>
                            </Popover.Content>
                          </Popover.Portal>
                        </Popover.Root>
                        {#if line.drafts}<Badge class="ms-1" tone="info">{line.drafts}</Badge>{/if}
                      </td>
                      <td class="num text-end max-sm:hidden">
                        {transfer ? number(line.sourceQty, l) : money(line.lineFils, l)}
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
            {#if manager && canDraft(g)}
              <footer class="flex justify-end border-t px-5 py-3">
                <Button
                  size="sm"
                  variant="soft"
                  disabled={busy}
                  onclick={() => draft([g])}
                  data-draft-one={transfer ? g.fromWarehouseCode : g.supplierCode}
                >
                  <FileText />{m.draft_one()}
                </Button>
              </footer>
            {/if}
          </section>
        {/each}
      </div>
    {/if}

    {#if plan.short.length}
      <section class="mt-4 rounded-xl border bg-card p-5 shadow-soft" data-repl-short>
        <h2 class="font-semibold">{m.repl_short()}</h2>
        <p class="mt-0.5 text-sm text-muted-foreground">{m.repl_short_hint()}</p>
        <ul class="mt-3 divide-y">
          {#each plan.short as line (`${line.itemId}-${line.warehouseId}`)}
            <li class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 text-sm">
              <span class="min-w-0">
                <a class="link" href={href(`/items/${line.itemId}`)}>{nameOf(line)}</a>
                <span class="num block text-[13px] text-muted-foreground">{line.sku}</span>
              </span>
              <span class="num text-end">
                {m.repl_needs({ code: line.warehouseCode, qty: number(line.wantedQty, l) })}
                <span class="text-muted-foreground">{unitsLabel(line.uom, line.wantedQty)}</span>
              </span>
            </li>
          {/each}
        </ul>
      </section>
    {/if}
  {/snippet}
</Await>
