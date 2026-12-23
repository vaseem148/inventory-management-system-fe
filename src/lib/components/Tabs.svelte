<script lang="ts" generics="V extends string">
  import { cn } from '$lib/utils'

  /**
   * A row of choices that filter a page. With `to` they are links (the choice lives in the address); with
   * `onchange` they are buttons.
   */
  let {
    options,
    value,
    to,
    onchange,
    label,
    class: className,
  }: {
    options: { value: V; label: string; count?: number | string }[]
    value: V
    to?: (value: V) => string
    onchange?: (value: V) => void
    label: string
    class?: string
  } = $props()

  /** On a narrow screen the strip scrolls: the chosen one is moved into view, the page stays where it is. */
  let strip: HTMLElement | undefined
  $effect(() => {
    void value
    const chosen = strip?.querySelector('[aria-current], [aria-pressed="true"]')
    if (!strip || !chosen || strip.scrollWidth <= strip.clientWidth) return
    const [frame, box] = [strip.getBoundingClientRect(), chosen.getBoundingClientRect()]
    strip.scrollLeft += box.left + box.width / 2 - (frame.left + frame.width / 2)
  })

  const item = (active: boolean) =>
    cn(
      'inline-flex h-9 shrink-0 items-center gap-2 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors max-sm:h-11',
      active
        ? 'bg-card text-foreground shadow-soft ring-1 ring-border'
        : 'text-muted-foreground hover:text-foreground',
    )
</script>

<div
  bind:this={strip}
  class={cn(
    'scroll-thin flex max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-muted/70 p-1',
    className,
  )}
  role={to ? undefined : 'group'}
  aria-label={label}
>
  {#each options as option (option.value)}
    {#if to}
      <a
        href={to(option.value)}
        class={item(option.value === value)}
        aria-current={option.value === value ? 'true' : undefined}
        data-sveltekit-noscroll
        data-tab={option.value}
      >
        {option.label}
        {#if option.count !== undefined}<span class="num text-[13px] text-muted-foreground">
            {option.count}
          </span>{/if}
      </a>
    {:else}
      <button
        type="button"
        class={item(option.value === value)}
        aria-pressed={option.value === value}
        onclick={() => onchange?.(option.value)}
        data-tab={option.value}
      >
        {option.label}
        {#if option.count !== undefined}<span class="num text-[13px] text-muted-foreground">
            {option.count}
          </span>{/if}
      </button>
    {/if}
  {/each}
</div>
