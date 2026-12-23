<script lang="ts">
  import { goto } from '$app/navigation'
  import { page } from '$app/state'
  import Search from '@lucide/svelte/icons/search'
  import { onDestroy } from 'svelte'
  import { cn, withQuery } from '$lib/utils'

  /**
   * A search that lives in the address as ?q=, so it survives a reload and Back. It follows the address when that
   * changes (Back, a link), and a pause in typing changes the address.
   */
  let {
    label,
    class: className,
    ...rest
  }: { label: string; class?: string; [data: `data-${string}`]: unknown } = $props()

  const current = $derived(page.url.searchParams.get('q') ?? '')
  let typed = $state<string | null>(null)
  let timer: ReturnType<typeof setTimeout> | undefined

  function changed(value: string) {
    typed = value
    clearTimeout(timer)
    timer = setTimeout(async () => {
      await goto(withQuery(page.url, { q: value.trim(), offset: undefined }), {
        keepFocus: true,
        noScroll: true,
        replaceState: true,
      })
      // From here on the address says what is searched, unless more was typed meanwhile.
      if (typed === value) typed = null
    }, 300)
  }

  // Leaving the page within that pause must not pull the person back.
  onDestroy(() => clearTimeout(timer))
</script>

<label class={cn('relative', className)}>
  <span class="sr-only">{label}</span>
  <Search
    class="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
  />
  <input
    class="input ps-9"
    type="search"
    placeholder={label}
    bind:value={() => typed ?? current, changed}
    {...rest}
  />
</label>
