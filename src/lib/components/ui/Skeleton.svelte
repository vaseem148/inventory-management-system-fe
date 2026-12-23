<script lang="ts">
  import { cn } from '$lib/utils'
  let { class: className, lines = 0 }: { class?: string; lines?: number } = $props()
</script>

{#if lines > 0}
  <div class="space-y-2.5" aria-hidden="true">
    {#each Array.from({ length: lines }, (_, i) => i) as i (i)}
      <div class={cn('h-4 animate-pulse rounded bg-muted', i === lines - 1 && 'w-2/3', className)}></div>
    {/each}
  </div>
{:else}
  <div class={cn('animate-pulse rounded-md bg-muted', className)} aria-hidden="true"></div>
{/if}
