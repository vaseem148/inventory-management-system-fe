<script lang="ts">
  import { goto } from '$app/navigation'
  import Trash from '@lucide/svelte/icons/trash'
  import ItemPicker from '$lib/components/ItemPicker.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Dialog from '$lib/components/ui/Dialog.svelte'
  import { act } from '$lib/act'
  import { api, data, type Schemas } from '$lib/api/client'
  import { catalog } from '$lib/catalog.svelte'
  import { href, nameOf } from '$lib/i18n'
  import { m } from '$lib/paraglide/messages'
  import { prefs } from '$lib/prefs.svelte'

  /** Drafts a transfer between two warehouses; it ships and arrives as separate steps. */
  let { open = $bindable(false) }: { open?: boolean } = $props()

  let from = $state(String(prefs.warehouse ?? catalog.warehouses[0]?.id ?? ''))
  let to = $state(String(catalog.warehouses.find((w) => String(w.id) !== from)?.id ?? ''))
  let note = $state('')
  let lines = $state<{ item: Schemas['ListItemsRow']; qty: number }[]>([])
  let busy = $state(false)

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    if (from === to || lines.length === 0) return
    busy = true
    const body: Schemas['TransferInput'] = {
      fromWarehouseId: Number(from),
      toWarehouseId: Number(to),
      note: note.trim() || undefined,
      lines: lines.map((line) => ({ itemId: line.item.id, qty: line.qty })),
    }
    const made = await act(
      (key) => data(api.POST('/api/transfers', { params: { header: { 'Idempotency-Key': key } }, body })),
      { success: (t) => m.tr_created_done({ number: t.number }), refresh: false },
    )
    if (made) {
      open = false
      lines = []
      note = ''
      await goto(href(`/transfers/${made.id}`))
    }
    // Only now: a second click while the page changes would be a second transfer.
    busy = false
  }
</script>

<Dialog bind:open title={m.tr_new()} description={m.tr_new_hint()}>
  <form id="new-transfer" class="grid gap-4" onsubmit={submit} data-transfer-form>
    <div class="grid grid-cols-2 gap-3">
      <label class="field">
        <span>{m.tr_from()}</span>
        <select class="input" bind:value={from} required>
          {#each catalog.warehouses as w (w.id)}<option value={String(w.id)}>
              {w.code} · {nameOf(w)}
            </option>{/each}
        </select>
      </label>
      <label class="field">
        <span>{m.tr_to()}</span>
        <select class="input" bind:value={to} required aria-invalid={from === to}>
          {#each catalog.warehouses as w (w.id)}<option value={String(w.id)}>
              {w.code} · {nameOf(w)}
            </option>{/each}
        </select>
      </label>
    </div>
    {#if from === to}<p class="text-sm text-danger" role="alert">{m.tr_same()}</p>{/if}
    <ItemPicker
      id="transfer-item"
      warehouse={Number(from)}
      onpick={(item) => {
        // An item stands on a transfer once, and a transfer holds 200 lines.
        if (lines.length < 200 && !lines.some((line) => line.item.id === item.id))
          lines.push({ item, qty: 1 })
      }}
    />
    {#if lines.length}
      <ul class="divide-y rounded-lg border">
        {#each lines as line, i (line.item.id)}
          <li class="flex items-center gap-3 px-3 py-2">
            <span class="min-w-0 flex-1">
              <span class="block truncate text-sm font-medium">{nameOf(line.item)}</span>
              <span class="num block text-[13px] text-muted-foreground">{line.item.sku}</span>
            </span>
            <input
              class="input num w-24 md:h-9"
              type="number"
              min="1"
              max="1000000"
              required
              bind:value={line.qty}
              aria-label={m.col_qty()}
            />
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={m.remove_line()}
              onclick={() => lines.splice(i, 1)}
            >
              <Trash />
            </Button>
          </li>
        {/each}
      </ul>
    {/if}
    <label class="field">
      <span>{m.note()}</span>
      <input class="input" bind:value={note} maxlength="500" />
    </label>
  </form>
  {#snippet footer()}
    <Button variant="secondary" onclick={() => (open = false)}>{m.cancel()}</Button>
    <Button
      type="submit"
      form="new-transfer"
      disabled={busy || from === to || lines.length === 0}
      data-transfer-save
    >
      {m.tr_save()}
    </Button>
  {/snippet}
</Dialog>
