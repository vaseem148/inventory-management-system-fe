<script lang="ts">
  import PageHeader from '$lib/components/PageHeader.svelte'
  import Empty from '$lib/components/ui/Empty.svelte'
  import Users from './Users.svelte'
  import Rules from './Rules.svelte'
  import ImportItems from './ImportItems.svelte'
  import { m } from '$lib/paraglide/messages'
  import { session } from '$lib/session.svelte'

  let { data } = $props()
</script>

<PageHeader title={m.nav_settings()} description={m.settings_hint()} />

{#if !session.can('admin', 'manager')}
  <div class="rounded-xl border bg-card"><Empty title={m.err_forbidden()} text={m.managers_only()} /></div>
{:else}
  <div class="grid gap-4">
    {#if session.can('admin')}
      <Users users={data.users} demo={data.demo} />
      {#if data.settings}<Rules settings={data.settings} />{/if}
    {/if}
    <ImportItems />
  </div>
{/if}
