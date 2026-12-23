<script lang="ts">
  import Ban from '@lucide/svelte/icons/ban'
  import Check from '@lucide/svelte/icons/check'
  import PackageOpen from '@lucide/svelte/icons/package-open'
  import Play from '@lucide/svelte/icons/play'
  import Truck from '@lucide/svelte/icons/truck'
  import TriangleAlert from '@lucide/svelte/icons/triangle-exclamation-point'
  import PageHeader from '$lib/components/PageHeader.svelte'
  import StatusBadge from '$lib/components/StatusBadge.svelte'
  import Await from '$lib/components/ui/Await.svelte'
  import Badge from '$lib/components/ui/Badge.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Card from '$lib/components/ui/Card.svelte'
  import Skeleton from '$lib/components/ui/Skeleton.svelte'
  import { act } from '$lib/act'
  import { ask } from '$lib/ask.svelte'
  import { api, data as get, type Schemas } from '$lib/api/client'
  import { catalog } from '$lib/catalog.svelte'
  import { day, money, number, when } from '$lib/format'
  import { href, locale, nameOf } from '$lib/i18n'
  import { unitsLabel } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'
  import { serialsIn } from '$lib/serials'
  import { session } from '$lib/session.svelte'

  let { data } = $props()
  const l = locale()
  let busy = $state(false)
  let packages = $state(1)
  let picked = $state<Record<number, number | null>>({})
  let serials = $state<Record<number, string>>({})

  const worker = $derived(session.can('admin', 'manager', 'staff'))
  const manager = $derived(session.can('admin', 'manager'))

  /** The way of an order and when each step was done. */
  const stepsOf = (so: Schemas['SalesOrder']) => [
    { label: m.so_confirmed(), at: so.createdAt },
    { label: m.so_picked(), at: so.pickedAt },
    { label: m.so_packed(), at: so.packedAt },
    { label: m.so_shipped(), at: so.shippedAt },
  ]

  async function run(path: 'allocate' | 'ship' | 'cancel', success: string, text?: string) {
    if (path === 'cancel' && !(await ask({ title: m.so_cancel_confirm(), text, action: m.cancel_order() })))
      return
    busy = true
    const id = data.id
    const params = { path: { id }, header: { 'Idempotency-Key': '' } }
    await act(
      (key) => {
        params.header['Idempotency-Key'] = key
        if (path === 'allocate') return get(api.POST('/api/sales-orders/{id}/allocate', { params }))
        if (path === 'ship') return get(api.POST('/api/sales-orders/{id}/ship', { params }))
        return get(api.POST('/api/sales-orders/{id}/cancel', { params }))
      },
      { success },
    )
    busy = false
  }

  async function pack() {
    busy = true
    const id = data.id
    await act(
      (key) =>
        get(
          api.POST('/api/sales-orders/{id}/pack', {
            params: { path: { id }, header: { 'Idempotency-Key': key } },
            body: { packages },
          }),
        ),
      { success: m.so_packed_done() },
    )
    busy = false
  }

  type Task = Schemas['OrderPickTasksRow']
  /** What is typed for a task; an emptied field is null, not the whole quantity. */
  const pickOf = (task: Task) => (task.id in picked ? picked[task.id] : task.qty - task.qtyPicked)
  /** The numbers typed for a task; until then those the API suggests, as many as are picked. */
  const serialsOf = (task: Task) =>
    serials[task.id] ?? task.suggestedSerials.slice(0, pickOf(task) ?? 0).join(' ')
  const scannedOf = (task: Task) => serialsIn(serialsOf(task))
  const pickable = (task: Task) => {
    const qty = pickOf(task)
    return (
      qty !== null &&
      Number.isInteger(qty) &&
      qty >= 0 &&
      qty <= task.qty - task.qtyPicked &&
      (!task.trackSerials || scannedOf(task).length === qty)
    )
  }

  async function confirmPick(task: Task) {
    const qty = pickOf(task)
    if (qty === null || !pickable(task)) return
    busy = true
    const list = scannedOf(task)
    await act(
      (key) =>
        get(
          api.POST('/api/picks/{id}/confirm', {
            params: { path: { id: task.id }, header: { 'Idempotency-Key': key } },
            body: { qty, serials: task.trackSerials ? list : undefined },
          }),
        ),
      { success: m.pick_done() },
    )
    busy = false
  }
</script>

<Await promise={data.order} of={data.id}>
  {#snippet loading()}<Skeleton class="mb-6 h-16 w-1/2" /><Skeleton class="h-96 rounded-xl" />{/snippet}
  {#snippet children(so)}
    {const client = $derived(catalog.customers.find((c) => c.id === so.customerId))}
    <PageHeader
      title={so.number}
      description={m.so_desc({
        customer: client ? nameOf(client) : so.customerName,
        warehouse: catalog.warehouseName(so.warehouseId, so.warehouseName),
      })}
    >
      {#snippet eyebrow()}
        <a href={href('/orders')} class="link">{m.nav_orders()}</a>
        <span aria-hidden="true">/</span>
        <StatusBadge kind="so" status={so.status} />
        {#if so.lostAt}<Badge tone="warning">{m.so_lost()}</Badge>{/if}
        <span>{m.requested_on({ date: day(so.requestedOn, l) })}</span>
      {/snippet}
      {#snippet actions()}
        {#if manager && so.status !== 'shipped' && so.status !== 'cancelled'}
          <Button
            variant="ghost"
            disabled={busy}
            onclick={() =>
              run(
                'cancel',
                m.so_cancelled_done(),
                so.lines.some((line) => line.qtyPicked > 0) ? m.so_cancel_text_picked() : m.so_cancel_text(),
              )}
            data-cancel-order
          >
            <Ban />{m.cancel_order()}
          </Button>
        {/if}
        {#if worker && so.status === 'confirmed'}
          <Button disabled={busy} onclick={() => run('allocate', m.so_allocated_done())} data-allocate>
            <Play />{m.so_allocate()}
          </Button>
        {/if}
        {#if worker && so.status === 'packed'}
          <Button
            disabled={busy}
            onclick={() => run('ship', m.so_shipped_done({ number: so.number }))}
            data-ship
          >
            <Truck />{m.so_ship()}
          </Button>
        {/if}
      {/snippet}
    </PageHeader>

    {#if so.short}
      <div
        class="mb-4 flex items-start gap-3 rounded-xl border border-warning/40 bg-warning-soft p-4 text-sm"
        role="status"
      >
        <TriangleAlert class="mt-0.5 size-5 shrink-0 text-accent-foreground dark:text-warning" />
        <p>{m.so_short()}</p>
      </div>
    {/if}

    <div class="grid gap-4 xl:grid-cols-3">
      <Card class="xl:col-span-2" title={m.col_lines()} padded={false}>
        <div class="scroll-thin overflow-x-auto">
          <table class="table">
            <thead>
              <tr>
                <th>{m.col_item()}</th>
                <th class="text-end">{m.col_ordered()}</th>
                <th class="text-end">{m.col_allocated()}</th>
                <th class="text-end">{m.col_picked()}</th>
                <th class="text-end">{m.col_shipped()}</th>
                <th class="text-end max-sm:hidden">{m.unit_price()}</th>
              </tr>
            </thead>
            <tbody>
              {#each so.lines as line (line.id)}
                <tr>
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
                  <td class="num text-end">{number(line.qtyAllocated, l)}</td>
                  <td class="num text-end">{number(line.qtyPicked, l)}</td>
                  <td class="num text-end">{number(line.qtyShipped, l)}</td>
                  <td class="num text-end max-sm:hidden">{money(line.unitPriceFils, l)}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title={m.so_progress()} fill>
        <ol class="relative grid gap-4 border-s ps-5 text-sm">
          {#each stepsOf(so) as step (step.label)}
            <li class="relative">
              <span
                class="absolute -start-[27px] top-0.5 flex size-4 items-center justify-center rounded-full border-2 {step.at
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card'}"
              >
                {#if step.at}<Check class="size-2.5" strokeWidth={4} />{/if}
              </span>
              <p class="font-medium">{step.label}</p>
              <p class="num text-[13px] text-muted-foreground">{step.at ? when(step.at, l) : m.not_yet()}</p>
            </li>
          {/each}
        </ol>
        {#if worker && so.status === 'picked'}
          <div class="mt-5 border-t pt-4">
            <label class="field">
              <span>{m.packages()}</span>
              <input class="input num" type="number" min="1" max="1000" bind:value={packages} />
            </label>
            <Button
              class="mt-3 w-full"
              disabled={busy || !Number.isInteger(packages) || packages < 1}
              onclick={pack}
              data-pack
            >
              <PackageOpen />{m.so_pack()}
            </Button>
          </div>
        {/if}
        {#if so.packages}<p class="mt-4 text-sm text-muted-foreground">
            {m.packages_n({ count: so.packages, n: number(so.packages, l) })}
          </p>{/if}
        <div class="mt-auto pt-5">
          {#if so.status !== 'cancelled'}
            {const units = $derived(so.lines.reduce((n, line) => n + line.qty, 0))}
            {const done = $derived(so.lines.reduce((n, line) => n + line.qtyPicked, 0))}
            <div class="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
              <span class="text-muted-foreground">{m.so_units_picked()}</span>
              <span class="num font-medium">{number(done, l)} / {number(units, l)}</span>
            </div>
            <div class="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <div
                class="h-full rounded-full bg-primary"
                style:width="{units ? (done / units) * 100 : 0}%"
              ></div>
            </div>
          {/if}
          <dl class="mt-4 grid grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 border-t pt-4 text-sm">
            <dt class="text-muted-foreground">{m.subtotal()}</dt>
            <dd class="num text-end">{money(so.subtotalFils, l)}</dd>
            <dt class="text-muted-foreground">{m.vat_5()}</dt>
            <dd class="num text-end">{money(so.vatFils, l)}</dd>
            <dt class="text-base font-semibold">{m.col_total()}</dt>
            <dd class="num text-end text-base font-semibold">{money(so.totalFils, l)}</dd>
          </dl>
        </div>
      </Card>
    </div>

    {#if so.picks.length}
      <Card class="mt-4" title={m.pick_list()} description={m.pick_list_hint()} padded={false}>
        <div class="scroll-thin overflow-x-auto">
          <table class="table" data-picks>
            <thead>
              <tr>
                <th>#</th>
                <th>{m.col_location()}</th>
                <th>{m.col_item()}</th>
                <th>{m.col_lot()}</th>
                <th class="text-end">{m.col_qty()}</th>
                <th>{m.col_status()}</th>
                <th><span class="sr-only">{m.actions()}</span></th>
              </tr>
            </thead>
            <tbody>
              {#each so.picks as task (task.id)}
                <tr>
                  <td class="num text-muted-foreground">{task.seq}</td>
                  <td class="num font-medium">{task.locationCode}</td>
                  <td>
                    {nameOf(task)} <span class="num block text-[13px] text-muted-foreground">{task.sku}</span>
                  </td>
                  <td class="num">
                    {task.lotCode ?? '—'}
                    {#if task.expiresOn}
                      <span class="block text-[13px] text-muted-foreground">{day(task.expiresOn, l)}</span>
                    {/if}
                  </td>
                  <td class="num text-end">
                    <bdi dir="ltr">{number(task.qtyPicked, l)} / {number(task.qty, l)}</bdi>
                  </td>
                  <td><StatusBadge kind="pick" status={task.status} /></td>
                  <td class="min-w-56">
                    {#if worker && task.status === 'open'}
                      <div class="flex items-center justify-end gap-2">
                        {#if task.trackSerials}
                          <input
                            class="input num md:h-9"
                            placeholder={m.serials()}
                            bind:value={() => serialsOf(task), (value) => (serials[task.id] = value)}
                            aria-label={m.serials()}
                          />
                        {/if}
                        <input
                          class="input num w-20 md:h-9"
                          type="number"
                          min="0"
                          max={task.qty - task.qtyPicked}
                          bind:value={() => pickOf(task), (value) => (picked[task.id] = value)}
                          aria-label={m.col_qty()}
                        />
                        <Button
                          size="sm"
                          disabled={busy || !pickable(task)}
                          onclick={() => confirmPick(task)}
                          data-confirm-pick={task.id}
                        >
                          <Check />{m.pick_confirm()}
                        </Button>
                      </div>
                    {:else if task.pickedByName}
                      <span class="text-[13px] text-muted-foreground">{task.pickedByName}</span>
                    {/if}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </Card>
    {/if}
  {/snippet}
</Await>
