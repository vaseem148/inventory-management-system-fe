<script lang="ts">
  import Dialog from '$lib/components/ui/Dialog.svelte'
  import { places } from '$lib/nav'
  import { m } from '$lib/paraglide/messages'

  let { open = $bindable(false) }: { open?: boolean } = $props()
</script>

<Dialog bind:open title={m.shortcuts()} description={m.shortcuts_hint()}>
  <dl class="grid grid-cols-[1fr_auto] gap-x-6 gap-y-2.5 text-sm">
    <dt>{m.palette_title()}</dt>
    <dd><span class="kbd">Ctrl</span> <span class="kbd">K</span></dd>
    <dt>{m.shortcut_search()}</dt>
    <dd><span class="kbd">/</span></dd>
    <dt>{m.shortcuts()}</dt>
    <dd><span class="kbd">?</span></dd>
    {#each places.filter((p) => p.key) as place (place.path)}
      <dt>{place.label()}</dt>
      <dd><span class="kbd">G</span> <span class="kbd">{place.key?.toUpperCase()}</span></dd>
    {/each}
  </dl>
</Dialog>
