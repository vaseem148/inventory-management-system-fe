<script lang="ts" generics="T">
  import type { Snippet } from 'svelte'
  import Empty from './Empty.svelte'
  import Button from './Button.svelte'
  import { invalidate } from '$app/navigation'
  import { locale } from '$lib/i18n'
  import { problemText } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'
  import { ApiError } from '$lib/problem'

  /**
   * Shows the skeleton only the first time. When the data is fetched again (a live change, a reconnect), the
   * last answer stays on screen until the new one is there, so nothing flickers; if that fetch fails, a line
   * above says that the numbers may be old. `of` names what is shown (a document's id): when it changes, the
   * old answer goes away at once, so nobody acts on one document while looking at another.
   */
  let {
    promise,
    of,
    children,
    loading,
  }: {
    promise: Promise<T>
    of?: string | number
    children: Snippet<[T]>
    loading?: Snippet
  } = $props()

  let value = $state.raw<{ v: T; of: string | number | undefined } | null>(null)
  let error = $state.raw<unknown>(null)
  const shown = $derived(value && value.of === of ? value : null)

  $effect(() => {
    let current = true
    const asked = of
    promise.then(
      (v) => {
        if (!current) return
        value = { v, of: asked }
        error = null
      },
      (e: unknown) => {
        if (current) error = e
      },
    )
    return () => {
      current = false
      error = null
    }
  })
</script>

{#if shown}
  {#if error}
    <p
      class="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border border-warning/40 bg-warning-soft px-4 py-2 text-sm"
      role="status"
      data-stale
    >
      {m.stale_note()}
      <Button size="sm" variant="secondary" onclick={() => invalidate('app:data')}>{m.try_again()}</Button>
    </p>
  {/if}
  {@render children(shown.v)}
{:else if error}
  <Empty
    tone="error"
    title={error instanceof ApiError && error.status === 404 ? m.error_not_found() : m.error_load()}
    text={error instanceof ApiError ? problemText(error.code, error.message, locale()).title : undefined}
  >
    <Button variant="secondary" onclick={() => invalidate('app:data')}>{m.try_again()}</Button>
  </Empty>
{:else}
  {@render loading?.()}
{/if}
