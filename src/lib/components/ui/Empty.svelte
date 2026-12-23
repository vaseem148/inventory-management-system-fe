<script lang="ts">
  import type { Snippet } from 'svelte'
  import { cn } from '$lib/utils'

  let {
    title,
    text,
    children,
    tone = 'calm',
    class: className,
  }: {
    title: string
    text?: string
    children?: Snippet
    tone?: 'calm' | 'done' | 'error'
    class?: string
  } = $props()
</script>

<div class={cn('flex flex-col items-center justify-center gap-3 px-6 py-12 text-center', className)}>
  <svg viewBox="0 0 96 72" class="h-16 w-24" aria-hidden="true">
    <g fill="none" stroke-width="2" stroke-linejoin="round">
      {#if tone === 'error'}
        <path d="M20 58h56L48 12z" class="fill-danger-soft stroke-danger" />
        <path d="M48 30v12m0 6v2" class="stroke-danger" stroke-linecap="round" />
      {:else}
        <path d="M16 30l32-16 32 16v28H16z" class="fill-muted stroke-border" />
        <path d="M30 58V38h36v20" class="fill-card stroke-border" />
        {#if tone === 'done'}
          <path d="M39 47l6 6 12-12" class="stroke-success" stroke-width="3" stroke-linecap="round" />
        {:else}
          <rect x="38" y="44" width="20" height="14" rx="1.5" class="fill-accent-soft stroke-accent" />
          <path d="M48 44v14" class="stroke-accent" />
        {/if}
        <g transform="translate(70 10)" class="stroke-accent">
          <rect x="-5" y="-5" width="10" height="10" class="fill-accent-soft" />
          <rect x="-5" y="-5" width="10" height="10" transform="rotate(45)" class="fill-accent-soft" />
        </g>
      {/if}
    </g>
  </svg>
  <p class="text-base font-semibold">{title}</p>
  {#if text}<p class="max-w-sm text-sm text-muted-foreground">{text}</p>{/if}
  {@render children?.()}
</div>
