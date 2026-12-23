<script lang="ts" module>
  export type Tone = 'neutral' | 'primary' | 'accent' | 'success' | 'warning' | 'danger' | 'info'
</script>

<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { cn } from '$lib/utils'

  let {
    tone = 'neutral',
    dot = false,
    class: className,
    children,
    ...rest
  }: HTMLAttributes<HTMLSpanElement> & { tone?: Tone; dot?: boolean } = $props()

  const tones: Record<Tone, string> = {
    neutral: 'bg-muted text-foreground/80 border-border',
    primary: 'bg-primary-soft text-primary-strong border-primary/20 dark:text-primary',
    accent: 'bg-accent-soft text-accent-foreground border-accent/30 dark:text-accent',
    success: 'bg-success-soft text-success border-success/25',
    warning: 'bg-warning-soft text-accent-foreground border-warning/30 dark:text-warning',
    danger: 'bg-danger-soft text-danger border-danger/25',
    info: 'bg-info-soft text-info border-info/25',
  }
  const dots: Record<Tone, string> = {
    neutral: 'bg-muted-foreground',
    primary: 'bg-primary',
    accent: 'bg-accent',
    success: 'bg-success',
    warning: 'bg-warning',
    danger: 'bg-danger',
    info: 'bg-info',
  }
</script>

<span
  class={cn(
    'inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-[13px] leading-none font-medium whitespace-nowrap',
    tones[tone],
    className,
  )}
  {...rest}
>
  {#if dot}<span class={cn('size-1.5 rounded-full', dots[tone])} aria-hidden="true"></span>{/if}
  {@render children?.()}
</span>
