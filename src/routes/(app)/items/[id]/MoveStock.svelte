<script lang="ts">
  import Dialog from '$lib/components/ui/Dialog.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import { act } from '$lib/act'
  import { api, data, type Schemas } from '$lib/api/client'
  import { number } from '$lib/format'
  import { locale } from '$lib/i18n'
  import { putawayWhy } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'
  import { serialsIn } from '$lib/serials'

  type Kind = 'relocate' | 'scrap' | 'adjust_in' | 'adjust_out'

  /** Puts stock away, moves it between bins, scraps it, or corrects it; every change becomes a line in the ledger. */
  let { open = $bindable(false), item }: { open?: boolean; item: Schemas['ItemDetail'] } = $props()

  const l = locale()
  let kind = $state<Kind>('relocate')
  /** The chosen place as "location-lot", so a list that changes meanwhile cannot switch it. */
  let from = $state('')
  let to = $state('')
  let lotCode = $state('')
  let qty = $state(1)
  let serialsOut = $state<string[]>([])
  let scanned = $state('')
  let note = $state('')
  let busy = $state(false)
  let problem = $state('')

  // The dispatch dock is closed to moves by hand: what lies there belongs to an order.
  const sources = $derived(
    item.stock.filter((s) => s.warehouseId && s.purpose !== 'dispatch' && s.onHand - s.reserved > 0),
  )
  const lots = $derived([...new Set(item.stock.map((s) => s.lotCode).filter((c): c is string => !!c))])
  const placeOf = (s: Schemas['ItemStockRow']) => `${s.locationId}-${s.lotId ?? 0}`
  const source = $derived(from ? sources.find((s) => placeOf(s) === from) : sources[0])
  const here = $derived(item.serials.filter((s) => s.locationId === source?.locationId))
  // The API sends 500 numbers of an item at the most. When some of this place are missing, they are typed or scanned.
  const typed = $derived(kind === 'adjust_in' || here.length < (source?.onHand ?? 0))
  const serials = $derived(
    typed ? serialsIn(scanned) : serialsOut.filter((s) => here.some((x) => x.serial === s)),
  )
  const serialsMissing = $derived(item.trackSerials && serials.length !== qty)
  const needsFrom = $derived(kind !== 'adjust_in')
  const needsTo = $derived(kind === 'relocate' || kind === 'adjust_in')

  const kinds: { value: Kind; label: () => string }[] = [
    { value: 'relocate', label: m.move_kind_relocate },
    { value: 'scrap', label: m.move_kind_scrap },
    { value: 'adjust_out', label: m.move_kind_adjust_out },
    { value: 'adjust_in', label: m.move_kind_adjust_in },
  ]

  // Bins that suit the item in the warehouse it is in, for the field "to".
  let bins = $state<Schemas['PutawaySuggestionRow'][]>([])
  const warehouse = $derived((needsFrom ? source : item.stock.find((s) => s.warehouseId))?.warehouseId)
  $effect(() => {
    if (!open || !needsTo || !warehouse) return
    let current = true
    data(api.GET('/api/putaway', { params: { query: { item: item.id, warehouse } } })).then(
      (found) => {
        if (current) bins = found
      },
      () => {},
    )
    return () => {
      current = false
      bins = []
    }
  })

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    problem = ''
    busy = true
    try {
      let toLocationId: number | undefined
      if (needsTo) {
        const found = await data(api.GET('/api/lookup', { params: { query: { code: to.trim() } } })).catch(
          () => null,
        )
        if (!found?.location) {
          problem = m.bin_unknown({ code: to.trim() })
          return
        }
        if (found.location.purpose === 'dispatch') {
          problem = m.err_dispatch_dock()
          return
        }
        toLocationId = found.location.id
      }
      const body: Schemas['MoveInput'] = {
        kind,
        itemId: item.id,
        qty,
        fromLocationId: needsFrom ? source?.locationId : undefined,
        toLocationId,
        serials: item.trackSerials ? serials : undefined,
        lotCode: needsFrom ? (source?.lotCode ?? undefined) : lotCode || undefined,
        note: note.trim() || undefined,
      }
      const done = await act(
        (key) => data(api.POST('/api/stock/moves', { params: { header: { 'Idempotency-Key': key } }, body })),
        { success: m.move_done() },
      )
      if (done) {
        open = false
        qty = 1
        note = ''
        to = ''
        serialsOut = []
        scanned = ''
      }
    } finally {
      busy = false
    }
  }
</script>

<Dialog bind:open title={m.move_stock()} description={m.move_stock_hint()}>
  <form id="move-stock" class="grid gap-4" onsubmit={submit}>
    <fieldset class="grid grid-cols-2 gap-2">
      <legend class="mb-1.5 text-sm font-medium text-foreground/80">{m.move_kind()}</legend>
      {#each kinds as k (k.value)}
        <label
          class="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm has-checked:border-primary has-checked:bg-primary-soft/60"
        >
          <input
            type="radio"
            name="kind"
            value={k.value}
            bind:group={kind}
            class="accent-[var(--color-primary)]"
          />
          {k.label()}
        </label>
      {/each}
    </fieldset>
    {#if needsFrom}
      <label class="field">
        <span>{m.move_from()}</span>
        <select
          class="input"
          bind:value={() => (source ? placeOf(source) : ''), (value) => (from = value)}
          required
          data-move-from
        >
          {#each sources as s (placeOf(s))}
            <option value={placeOf(s)}>
              {s.locationCode}{s.purpose === 'receiving' ? ` (${m.on_dock()})` : ''}{s.lotCode
                ? ` · ${s.lotCode}`
                : ''} · {m.free_n({
                qty: number(s.onHand - s.reserved, l),
              })}
            </option>
          {/each}
        </select>
      </label>
    {/if}
    {#if needsTo}
      <label class="field">
        <span>{m.move_to()}</span>
        <input
          class="input num"
          bind:value={to}
          list="move-bins"
          required
          placeholder={bins[0]?.code ?? 'JAFZ-A01-02-1'}
          autocomplete="off"
          data-move-to
        />
        <datalist id="move-bins">
          {#each bins.filter((b) => b.id !== source?.locationId) as b (b.id)}
            <option value={b.code}>{putawayWhy(b.why)}</option>
          {/each}
        </datalist>
      </label>
    {/if}
    {#if kind === 'adjust_in' && item.trackLots}
      <label class="field">
        <span>{m.col_lot()}</span>
        <select class="input" bind:value={lotCode} required>
          {#each lots as code (code)}<option value={code}>{code}</option>{/each}
        </select>
      </label>
    {/if}
    <label class="field">
      <span>{m.col_qty()}</span>
      <input
        class="input num"
        type="number"
        min="1"
        max={needsFrom && source ? source.onHand - source.reserved : 1_000_000}
        bind:value={qty}
        required
      />
    </label>
    {#if item.trackSerials && typed}
      <label class="field">
        <span>{m.serials_hint({ qty })}</span>
        <textarea class="input num" rows="2" bind:value={scanned} data-move-serials="typed"></textarea>
      </label>
    {:else if item.trackSerials}
      <fieldset data-move-serials="list">
        <legend class="mb-1.5 text-sm font-medium text-foreground/80">
          {m.move_serials({ chosen: serials.length, qty })}
        </legend>
        <div class="scroll-thin grid max-h-44 grid-cols-2 gap-1.5 overflow-y-auto">
          {#each here as s (s.id)}
            <label
              class="flex min-h-10 cursor-pointer items-center gap-2 rounded-md border px-2.5 text-[13px] max-md:min-h-11"
            >
              <input
                type="checkbox"
                value={s.serial}
                bind:group={serialsOut}
                disabled={serials.length >= qty && !serialsOut.includes(s.serial)}
                class="accent-[var(--color-primary)]"
              />
              <span class="num truncate">{s.serial}</span>
            </label>
          {/each}
        </div>
      </fieldset>
    {/if}
    <label class="field">
      <span>{kind === 'relocate' ? m.note() : m.note_why()}</span>
      <input
        class="input"
        bind:value={note}
        required={kind !== 'relocate'}
        maxlength="500"
        placeholder={kind === 'relocate' ? m.note_placeholder() : m.note_why_placeholder()}
      />
    </label>
    {#if problem}<p class="text-sm text-danger" role="alert">{problem}</p>{/if}
  </form>
  {#snippet footer()}
    <Button variant="secondary" onclick={() => (open = false)}>{m.cancel()}</Button>
    <Button type="submit" form="move-stock" disabled={busy || (needsFrom && !source) || serialsMissing}>
      {m.move_confirm()}
    </Button>
  {/snippet}
</Dialog>
