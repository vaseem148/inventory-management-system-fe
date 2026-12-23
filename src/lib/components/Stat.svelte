<script lang="ts">
  import type { Snippet } from 'svelte'
  import { cn } from '$lib/utils'

  let {
    label,
    value,
    hint,
    tone = 'plain',
    icon,
    tint = 'primary',
    href,
    children,
  }: {
    label: string
    value: string
    hint?: string
    tone?: 'plain' | 'good' | 'warn' | 'bad'
    icon?: Snippet
    /** The colour behind the icon. */
    tint?: 'primary' | 'success' | 'info' | 'accent'
    href?: string
    /** A small picture of the number: a bar, a line. */
    children?: Snippet
  } = $props()

  const tints = {
    primary: 'bg-primary-soft text-primary-strong dark:text-primary',
    success: 'bg-success-soft text-success',
    info: 'bg-info-soft text-info',
    accent: 'bg-accent-soft text-accent-foreground dark:text-accent',
  }
  const hints = {
    plain: 'text-muted-foreground',
    good: 'text-success',
    warn: 'text-accent-foreground dark:text-warning',
    bad: 'text-danger',
  }
</script>

<svelte:element
  this={href ? 'a' : 'div'}
  {href}
  class={cn(
    'group relative flex flex-col gap-1 overflow-hidden rounded-xl border bg-card p-4 shadow-soft',
    href && 'transition-colors hover:border-primary/40',
  )}
>
  <div class="flex items-center justify-between gap-2 text-[13px] font-medium text-muted-foreground">
    <span>{label}</span>
    {#if icon}<span
        class={cn(
          'inline-flex size-9 shrink-0 items-center justify-center rounded-lg [&_svg]:size-[18px]',
          tints[tint],
        )}
      >
        {@render icon()}
      </span>{/if}
  </div>
  <div class="num text-xl font-semibold tracking-tight sm:text-2xl">{value}</div>
  {#if hint}<div class={cn('text-[13px]', hints[tone])}>{hint}</div>{/if}
  {#if children}<div class="mt-auto pt-3">{@render children()}</div>{/if}
</svelte:element>
