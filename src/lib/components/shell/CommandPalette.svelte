<script lang="ts">
  import { Command, Dialog } from 'bits-ui'
  import { goto } from '$app/navigation'
  import Search from '@lucide/svelte/icons/search'
  import Package from '@lucide/svelte/icons/package'
  import Smartphone from '@lucide/svelte/icons/smartphone'
  import Moon from '@lucide/svelte/icons/moon'
  import ScanLine from '@lucide/svelte/icons/scan-line'
  import { setMode, mode } from 'mode-watcher'
  import { api, data, type Schemas } from '$lib/api/client'
  import { href, nameOf } from '$lib/i18n'
  import { visibleGroups } from '$lib/nav'
  import { m } from '$lib/paraglide/messages'

  let { open = $bindable(false) }: { open?: boolean } = $props()
  let query = $state('')
  let items = $state<Schemas['ListItemsRow'][]>([])
  let timer: ReturnType<typeof setTimeout> | undefined

  $effect(() => {
    const q = query.trim()
    clearTimeout(timer)
    if (q.length < 2) {
      items = []
      return
    }
    timer = setTimeout(async () => {
      try {
        const page = await data(api.GET('/api/items', { params: { query: { q, limit: 6 } } }))
        if (query.trim() === q) items = page.items
      } catch {
        items = []
      }
    }, 160)
  })

  $effect(() => {
    if (!open) query = ''
  })

  function go(path: string) {
    open = false
    void goto(href(path))
  }

  const itemClass =
    'flex h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm outline-none data-selected:bg-primary-soft data-selected:text-primary-strong dark:data-selected:text-primary [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground'
  const headingClass = 'px-3 pt-3 pb-1.5 text-[13px] font-medium text-muted-foreground'
</script>

<Dialog.Root bind:open>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-50 bg-[oklch(0.2_0.03_210/0.42)] backdrop-blur-[2px]" />
    <Dialog.Content
      class="fixed top-[12vh] left-1/2 z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border bg-popover shadow-2xl outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-[0.98]"
    >
      <Dialog.Title class="sr-only">{m.palette_title()}</Dialog.Title>
      <Command.Root shouldFilter={true} class="flex flex-col" label={m.palette_title()}>
        <div class="flex items-center gap-3 border-b px-4">
          <Search class="size-5 text-muted-foreground" />
          <Command.Input
            bind:value={query}
            placeholder={m.palette_placeholder()}
            class="h-14 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground"
            aria-label={m.palette_placeholder()}
          />
          <span class="kbd">Esc</span>
        </div>
        <Command.List class="max-h-[60vh] overflow-y-auto p-2 scroll-thin">
          <Command.Viewport>
            <Command.Empty class="px-3 py-8 text-center text-sm text-muted-foreground">
              {m.palette_empty()}
            </Command.Empty>
            {#if items.length > 0}
              <Command.Group>
                <Command.GroupHeading class={headingClass}>{m.nav_items()}</Command.GroupHeading>
                <Command.GroupItems>
                  {#each items as item (item.id)}
                    <Command.Item
                      value={`item-${item.id}`}
                      keywords={[query]}
                      class={itemClass}
                      onSelect={() => go(`/items/${item.id}`)}
                    >
                      <Package />
                      <span class="min-w-0 flex-1 truncate">{nameOf(item)}</span>
                      <span class="font-mono text-[13px] text-muted-foreground" dir="ltr">{item.sku}</span>
                    </Command.Item>
                  {/each}
                </Command.GroupItems>
              </Command.Group>
            {/if}
            {#each visibleGroups() as group (group.label())}
              <Command.Group>
                <Command.GroupHeading class={headingClass}>{group.label()}</Command.GroupHeading>
                <Command.GroupItems>
                  {#each group.places as place (place.path)}
                    {const Icon = $derived(place.icon)}
                    <Command.Item value={place.label()} class={itemClass} onSelect={() => go(place.path)}>
                      <Icon />
                      <span class="flex-1">{place.label()}</span>
                      {#if place.key}<span class="kbd">G</span><span class="kbd">
                          {place.key.toUpperCase()}
                        </span>{/if}
                    </Command.Item>
                  {/each}
                </Command.GroupItems>
              </Command.Group>
            {/each}
            <Command.Group>
              <Command.GroupHeading class={headingClass}>{m.palette_actions()}</Command.GroupHeading>
              <Command.GroupItems>
                <Command.Item value={m.nav_phone()} class={itemClass} onSelect={() => go('/m')}>
                  <Smartphone />{m.nav_phone()}
                </Command.Item>
                <Command.Item value={m.phone_scan()} class={itemClass} onSelect={() => go('/m/lookup')}>
                  <ScanLine />{m.phone_scan()}
                </Command.Item>
                <Command.Item
                  value={m.theme_toggle()}
                  class={itemClass}
                  onSelect={() => {
                    setMode(mode.current === 'dark' ? 'light' : 'dark')
                    open = false
                  }}
                >
                  <Moon />{m.theme_toggle()}
                </Command.Item>
              </Command.GroupItems>
            </Command.Group>
          </Command.Viewport>
        </Command.List>
      </Command.Root>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
