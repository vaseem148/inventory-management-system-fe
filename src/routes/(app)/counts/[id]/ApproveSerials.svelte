<script lang="ts">
  import Button from '$lib/components/ui/Button.svelte'
  import Dialog from '$lib/components/ui/Dialog.svelte'
  import type { Schemas } from '$lib/api/client'
  import { number } from '$lib/format'
  import { locale, nameOf } from '$lib/i18n'
  import { m } from '$lib/paraglide/messages'
  import { serialsThere } from '$lib/serials'

  /** Approves a counted item with serial numbers: the manager says which units are really there. */
  let {
    line,
    busy,
    onapprove,
    onclose,
  }: {
    line: Schemas['CountLine']
    busy: boolean
    onapprove: (serials: string[]) => void
    onclose: () => void
  } = $props()

  const l = locale()
  let open = $state(true)
  /** As many of the expected ones as were counted; which of them are missing is what the person says. */
  let ticked = $derived(line.expectedSerials.slice(0, line.countedQty ?? 0))
  let found = $state('')

  const counted = $derived(line.countedQty ?? 0)
  const serials = $derived(serialsThere(ticked, found))

  $effect(() => {
    if (!open) onclose()
  })

  function submit(event: SubmitEvent) {
    event.preventDefault()
    if (serials.length === counted) onapprove(serials)
  }
</script>

<Dialog
  bind:open
  title={m.serials_there_title({ count: counted, n: number(counted, l), item: nameOf(line) })}
  description={m.serials_there_hint({ bin: line.locationCode })}
>
  <form id="approve-serials" class="grid gap-4" onsubmit={submit} data-approve-serials>
    {#if line.expectedSerials.length}
      <fieldset>
        <legend class="mb-1.5 text-sm font-medium text-foreground/80">{m.serials()}</legend>
        <div class="scroll-thin grid max-h-60 grid-cols-2 gap-1.5 overflow-y-auto">
          {#each line.expectedSerials as serial (serial)}
            <label
              class="flex min-h-10 cursor-pointer items-center gap-2 rounded-md border px-2.5 text-[13px] max-md:min-h-11"
            >
              <input
                type="checkbox"
                value={serial}
                bind:group={ticked}
                class="accent-[var(--color-primary)]"
              />
              <span class="num truncate">{serial}</span>
            </label>
          {/each}
        </div>
      </fieldset>
    {/if}
    <label class="field">
      <span>{m.serials_found()}</span>
      <textarea class="input num" rows="2" bind:value={found}></textarea>
    </label>
    <p
      class="text-[13px] {serials.length === counted ? 'text-muted-foreground' : 'text-danger'}"
      role="status"
    >
      {m.serials_count({ given: number(serials.length, l), qty: number(counted, l) })}
    </p>
  </form>
  {#snippet footer()}
    <Button variant="secondary" onclick={() => (open = false)}>{m.cancel()}</Button>
    <Button type="submit" form="approve-serials" disabled={busy || serials.length !== counted}>
      {m.approve()}
    </Button>
  {/snippet}
</Dialog>
