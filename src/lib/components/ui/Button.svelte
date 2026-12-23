<script lang="ts" module>
  import { tv, type VariantProps } from 'tailwind-variants'

  export const button = tv({
    base: 'inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-[color,background-color,box-shadow,transform] outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/35 active:translate-y-px disabled:pointer-events-none disabled:opacity-55 aria-disabled:pointer-events-none aria-disabled:opacity-55 [&_svg]:size-4 [&_svg]:shrink-0',
    variants: {
      variant: {
        primary: 'bg-primary text-primary-foreground shadow-sm hover:bg-primary-strong',
        accent: 'bg-accent text-accent-foreground shadow-sm hover:brightness-105',
        secondary: 'border bg-card text-foreground shadow-xs hover:bg-muted',
        ghost: 'text-foreground/80 hover:bg-muted hover:text-foreground',
        danger: 'bg-danger text-white shadow-sm hover:brightness-110',
        soft: 'bg-primary-soft text-primary-strong hover:brightness-[0.98] dark:text-primary',
      },
      size: {
        // Phones get 44 px targets; a pointer can do with less.
        sm: 'h-8 px-3 text-[13px] max-md:h-11',
        md: 'h-10 px-4 max-md:h-11',
        lg: 'h-12 px-5 text-base',
        icon: 'size-10 max-md:size-11',
        'icon-sm': 'size-8 max-md:size-11',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  })

  export type ButtonVariant = VariantProps<typeof button>['variant']
  export type ButtonSize = VariantProps<typeof button>['size']
</script>

<script lang="ts">
  import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements'
  import { cn } from '$lib/utils'

  type Props = (HTMLButtonAttributes & HTMLAnchorAttributes) & {
    variant?: ButtonVariant
    size?: ButtonSize
    href?: string
    ref?: HTMLElement | null
  }

  let {
    variant = 'primary',
    size = 'md',
    href,
    class: className,
    type = 'button',
    ref = $bindable(null),
    children,
    ...rest
  }: Props = $props()
</script>

{#if href}
  <a bind:this={ref} {href} class={cn(button({ variant, size }), className)} {...rest}>
    {@render children?.()}
  </a>
{:else}
  <button bind:this={ref} {type} class={cn(button({ variant, size }), className)} {...rest}>
    {@render children?.()}
  </button>
{/if}
