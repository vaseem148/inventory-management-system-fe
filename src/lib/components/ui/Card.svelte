<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { HTMLAttributes } from 'svelte/elements'
  import { cn } from '$lib/utils'

  type Props = HTMLAttributes<HTMLElement> & {
    title?: string
    description?: string
    actions?: Snippet
    /** The heading level of the title inside the page. */
    level?: 2 | 3
    padded?: boolean
    /** The content takes the height that the card gets from its row: for charts. */
    fill?: boolean
  }

  let {
    title,
    description,
    actions,
    level = 2,
    padded = true,
    fill = false,
    class: className,
    children,
    ...rest
  }: Props = $props()
</script>

<section
  class={cn('rounded-xl border bg-card text-card-foreground shadow-soft', fill && 'flex flex-col', className)}
  {...rest}
>
  {#if title || actions}
    <header class="flex flex-wrap items-start justify-between gap-3 px-5 pt-4">
      <div class="min-w-0">
        {#if title}
          <svelte:element this={`h${level}`} class="text-[15px] font-semibold tracking-tight">
            {title}
          </svelte:element>
        {/if}
        {#if description}
          <p class="mt-0.5 text-sm text-muted-foreground">{description}</p>
        {/if}
      </div>
      {#if actions}<div class="flex items-center gap-2 print:hidden">{@render actions()}</div>{/if}
    </header>
  {/if}
  <div class={cn(padded && 'p-5', padded && (title || actions) && 'pt-3', fill && 'flex flex-1 flex-col')}>
    {@render children?.()}
  </div>
</section>
