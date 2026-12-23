<script lang="ts">
  import type { Snippet } from 'svelte'
  import { m } from '$lib/paraglide/messages'

  let {
    title,
    description,
    eyebrow,
    actions,
  }: { title: string; description?: string; eyebrow?: Snippet; actions?: Snippet } = $props()
</script>

<svelte:head><title>{title} · {m.the_system()}</title></svelte:head>

<header class="mb-6 flex flex-wrap items-end justify-between gap-4">
  <div class="min-w-0">
    {#if eyebrow}<div
        class="mb-1.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground max-md:[&_a]:inline-flex max-md:[&_a]:min-h-11 max-md:[&_a]:items-center"
      >
        {@render eyebrow()}
      </div>{/if}
    <h1 class="text-2xl font-semibold tracking-tight text-balance sm:text-[28px]">{title}</h1>
    {#if description}<p class="mt-1.5 max-w-2xl text-sm text-muted-foreground">{description}</p>{/if}
  </div>
  {#if actions}<div class="flex max-w-full flex-wrap items-center gap-2 print:hidden">
      {@render actions()}
    </div>{/if}
</header>
