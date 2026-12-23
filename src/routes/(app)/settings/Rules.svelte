<script lang="ts">
  import { untrack } from 'svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Card from '$lib/components/ui/Card.svelte'
  import { act } from '$lib/act'
  import { api, data, type Schemas } from '$lib/api/client'
  import { m } from '$lib/paraglide/messages'

  /** The numbers behind counts and replenishment, in the units people think in (AED, percent). */
  let { settings }: { settings: Schemas['Settings'] } = $props()

  let form = $state({ percent: 0, valueAed: 0, holding: 0, orderAed: 0, review: 0, a: 0, b: 0, c: 0 })
  let busy = $state(false)

  // What the API last said, as the form shows it. While something else is typed, a live refetch leaves it alone.
  let saved = ''

  $effect(() => {
    const levels = settings.serviceLevels as Record<string, number>
    const next = {
      percent: settings.countApprovalPercent,
      valueAed: settings.countApprovalValueFils / 100,
      holding: Math.round(settings.holdingRate * 1000) / 10,
      orderAed: settings.orderCostFils / 100,
      review: settings.reviewDays,
      a: Math.round((levels.A ?? 0.98) * 1000) / 10,
      b: Math.round((levels.B ?? 0.95) * 1000) / 10,
      c: Math.round((levels.C ?? 0.9) * 1000) / 10,
    }
    if (saved === '' || untrack(() => JSON.stringify(form)) === saved) form = next
    saved = JSON.stringify(next)
  })

  async function save(event: SubmitEvent) {
    event.preventDefault()
    busy = true
    const body: Schemas['Settings'] = {
      countApprovalPercent: form.percent,
      countApprovalValueFils: Math.round(form.valueAed * 100),
      holdingRate: form.holding / 100,
      orderCostFils: Math.round(form.orderAed * 100),
      reviewDays: form.review,
      serviceLevels: { A: form.a / 100, B: form.b / 100, C: form.c / 100 },
    }
    const done = await act(
      (key) => data(api.PUT('/api/settings', { params: { header: { 'Idempotency-Key': key } }, body })),
      {
        success: m.settings_saved(),
      },
    )
    busy = false
    if (done) saved = JSON.stringify(form)
  }
</script>

<Card title={m.rules()} description={m.rules_hint()}>
  <form class="grid gap-6" onsubmit={save} data-settings>
    <fieldset class="grid gap-4 sm:grid-cols-2">
      <legend class="mb-2 text-sm font-semibold">{m.rules_counts()}</legend>
      <label class="field">
        <span>{m.rule_percent()}</span><input
          class="input num"
          type="number"
          min="0"
          max="100"
          step="0.5"
          required
          bind:value={form.percent}
        />
      </label>
      <label class="field">
        <span>{m.rule_value()}</span><input
          class="input num"
          type="number"
          min="0"
          step="1"
          max="1000000"
          required
          bind:value={form.valueAed}
        />
      </label>
    </fieldset>
    <fieldset class="grid gap-4 sm:grid-cols-3">
      <legend class="mb-2 text-sm font-semibold">{m.rules_buying()}</legend>
      <label class="field">
        <span>{m.rule_holding()}</span><input
          class="input num"
          type="number"
          min="0"
          max="100"
          step="0.5"
          required
          bind:value={form.holding}
        />
      </label>
      <label class="field">
        <span>{m.rule_order_cost()}</span><input
          class="input num"
          type="number"
          min="0"
          step="1"
          max="1000000"
          required
          bind:value={form.orderAed}
        />
      </label>
      <label class="field">
        <span>{m.rule_review()}</span><input
          class="input num"
          type="number"
          min="1"
          max="90"
          required
          bind:value={form.review}
        />
      </label>
    </fieldset>
    <fieldset class="grid gap-4 sm:grid-cols-3">
      <legend class="mb-2 text-sm font-semibold">{m.rules_service()}</legend>
      <label class="field">
        <span>{m.class_n({ abc: 'A' })}</span><input
          class="input num"
          type="number"
          min="50"
          max="99.9"
          step="0.1"
          required
          bind:value={form.a}
        />
      </label>
      <label class="field">
        <span>{m.class_n({ abc: 'B' })}</span><input
          class="input num"
          type="number"
          min="50"
          max="99.9"
          step="0.1"
          required
          bind:value={form.b}
        />
      </label>
      <label class="field">
        <span>{m.class_n({ abc: 'C' })}</span><input
          class="input num"
          type="number"
          min="50"
          max="99.9"
          step="0.1"
          required
          bind:value={form.c}
        />
      </label>
    </fieldset>
    <div class="flex justify-end"><Button type="submit" disabled={busy}>{m.save()}</Button></div>
  </form>
</Card>
