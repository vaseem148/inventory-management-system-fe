<script lang="ts">
  import { Dialog } from 'bits-ui'
  import X from '@lucide/svelte/icons/x'
  import type { Snippet } from 'svelte'
  import { m } from '$lib/paraglide/messages'
  import { cn } from '$lib/utils'

  let {
    open = $bindable(false),
    title,
    description,
    children,
    footer,
    side = false,
    class: className,
  }: {
    open?: boolean
    title: string
    description?: string
    children?: Snippet
    footer?: Snippet
    /** A panel along the side instead of a box in the middle. */
    side?: boolean
    class?: string
  } = $props()
</script>

<Dialog.Root bind:open>
  <Dialog.Portal>
    <Dialog.Overlay
      class="fixed inset-0 z-50 bg-[oklch(0.2_0.03_210/0.42)] backdrop-blur-[2px] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0"
    />
    <Dialog.Content
      class={cn(
        'fixed z-50 flex flex-col border bg-popover text-foreground shadow-2xl outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0',
        side
          ? 'inset-y-0 end-0 h-dvh w-full max-w-lg data-[state=open]:slide-in-from-right-8 rtl:data-[state=open]:slide-in-from-left-8 sm:rounded-s-2xl'
          : 'top-1/2 left-1/2 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl data-[state=open]:zoom-in-[0.98]',
        className,
      )}
    >
      <div class="flex items-start justify-between gap-4 border-b px-6 py-4">
        <div class="min-w-0">
          <Dialog.Title class="text-lg font-semibold tracking-tight">{title}</Dialog.Title>
          {#if description}
            <Dialog.Description class="mt-1 text-sm text-muted-foreground">{description}</Dialog.Description>
          {/if}
        </div>
        <Dialog.Close
          class="-me-2 inline-flex size-10 max-md:size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label={m.close()}
        >
          <X class="size-5" />
        </Dialog.Close>
      </div>
      <div class="min-h-0 flex-1 overflow-y-auto px-6 py-5">{@render children?.()}</div>
      {#if footer}
        <div class="flex flex-wrap justify-end gap-2 border-t px-6 py-4">{@render footer()}</div>
      {/if}
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
