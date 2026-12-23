<script lang="ts">
  import Badge from '$lib/components/ui/Badge.svelte'
  import { statusLabel, statusTone, type DocumentKind } from '$lib/labels'

  let { kind, status }: { kind: DocumentKind; status: string } = $props()
</script>

<Badge tone={statusTone(status)} dot data-status={status}>{statusLabel(kind, status)}</Badge>
