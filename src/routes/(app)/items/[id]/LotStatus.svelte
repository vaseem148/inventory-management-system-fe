<script lang="ts">
  import Dialog from '$lib/components/ui/Dialog.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import { act } from '$lib/act'
  import { api, data, type Schemas } from '$lib/api/client'
  import { statusLabel } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'

  type Status = 'available' | 'quarantine' | 'blocked'
  const statuses: Status[] = ['available', 'quarantine', 'blocked']

  /** Puts a lot on hold (quarantine or blocked) or releases it; held lots are never picked. */
  let {
    lot = $bindable(),
    item,
  }: { lot: { id: number; code: string; status: string } | null; item: Schemas['ItemDetail'] } = $props()

  let open = $state(true)
  let status = $state<Status>(lot?.status === 'available' ? 'quarantine' : 'available')
  let reason = $state('')
  let busy = $state(false)

  $effect(() => {
    if (!open) lot = null
  })

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    if (!lot) return
    busy = true
    const id = lot.id
    const done = await act(
      (key) =>
        data(
          api.POST('/api/lots/{id}/status', {
            params: { path: { id }, header: { 'Idempotency-Key': key } },
            body: { status, reason: reason.trim() || undefined },
          }),
        ),
      { success: m.lot_changed() },
    )
    busy = false
    if (done) open = false
  }
</script>

<Dialog bind:open title={m.lot_title({ code: lot?.code ?? '' })} description={m.lot_hint({ item: item.sku })}>
  <form id="lot-status" class="grid gap-4" onsubmit={submit}>
    <label class="field">
      <span>{m.col_status()}</span>
      <select class="input" bind:value={status}>
        {#each statuses as s (s)}
          <option value={s}>{statusLabel('lot', s)}</option>
        {/each}
      </select>
    </label>
    <label class="field">
      <span>{m.reason()}</span>
      <input
        class="input"
        bind:value={reason}
        required={status !== 'available'}
        placeholder={m.lot_reason_placeholder()}
      />
    </label>
  </form>
  {#snippet footer()}
    <Button variant="secondary" onclick={() => (open = false)}>{m.cancel()}</Button>
    <Button type="submit" form="lot-status" disabled={busy}>{m.save()}</Button>
  {/snippet}
</Dialog>
