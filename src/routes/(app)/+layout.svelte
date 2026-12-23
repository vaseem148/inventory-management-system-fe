<script lang="ts">
  import AppShell from '$lib/components/shell/AppShell.svelte'
  import LiveToasts from '$lib/components/shell/LiveToasts.svelte'

  import SessionGuard from '$lib/components/shell/SessionGuard.svelte'

  let { children } = $props()
</script>

<SessionGuard />
<LiveToasts />
<AppShell>{@render children()}</AppShell>
