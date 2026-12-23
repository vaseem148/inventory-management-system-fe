<script lang="ts">
  import { cn } from '$lib/utils'
  /** Najma means star: two squares, one turned an eighth, as on old storehouse doors. */
  let { class: className }: { class?: string } = $props()
</script>

<svg viewBox="0 0 40 40" class={cn('size-9', className)} aria-hidden="true">
  <rect width="40" height="40" rx="11" class="fill-primary" />
  <g
    transform="translate(20 20)"
    class="stroke-accent"
    fill="none"
    stroke-width="2.4"
    stroke-linejoin="round"
  >
    <rect x="-9" y="-9" width="18" height="18" />
    <rect x="-9" y="-9" width="18" height="18" transform="rotate(45)" />
  </g>
  <circle cx="20" cy="20" r="3.2" class="fill-accent" />
</svg>
