<script lang="ts">
  import { cn } from '$lib/utils'

  /** The shape of a series beside its number. A picture only: the number and its hint carry the meaning. */
  let { values, label, class: className }: { values: number[]; label: string; class?: string } = $props()

  const points = $derived.by(() => {
    const top = Math.max(1, ...values)
    const step = 100 / Math.max(1, values.length - 1)
    return values.map((v, i) => `${(i * step).toFixed(2)},${(30 - (v / top) * 27).toFixed(2)}`)
  })
</script>

{#if values.length > 1}
  <div class={cn('flex items-end gap-2.5', className)} aria-hidden="true">
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" class="h-8 min-w-0 flex-1">
      <polygon points="0,32 {points.join(' ')} 100,32" class="fill-current opacity-15" />
      <polyline
        points={points.join(' ')}
        class="fill-none stroke-current stroke-2 [stroke-linejoin:round]"
        vector-effect="non-scaling-stroke"
      />
    </svg>
    <span class="shrink-0 text-[13px] leading-none text-muted-foreground max-sm:hidden">{label}</span>
  </div>
{/if}
