<script lang="ts">
  import type { Snippet } from 'svelte'
  import { goto } from '$app/navigation'
  import { Dialog } from 'bits-ui'
  import Menu from '@lucide/svelte/icons/menu'
  import Search from '@lucide/svelte/icons/search'
  import Sidebar from './Sidebar.svelte'
  import WarehouseSwitcher from './WarehouseSwitcher.svelte'
  import SyncStatus from './SyncStatus.svelte'
  import LiveDot from './LiveDot.svelte'
  import ThemeToggle from './ThemeToggle.svelte'
  import LanguageSwitch from './LanguageSwitch.svelte'
  import UserMenu from './UserMenu.svelte'
  import CommandPalette from './CommandPalette.svelte'
  import Ask from './Ask.svelte'
  import Paper from './Paper.svelte'
  import Shortcuts from './Shortcuts.svelte'
  import { href } from '$lib/i18n'
  import { places } from '$lib/nav'
  import { m } from '$lib/paraglide/messages'

  let { children }: { children: Snippet } = $props()
  let palette = $state(false)
  let help = $state(false)
  let menu = $state(false)
  let pendingG = 0

  function typing(target: EventTarget | null) {
    const el = target as HTMLElement | null
    return !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))
  }

  function onkeydown(event: KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault()
      palette = !palette
      return
    }
    if (event.ctrlKey || event.metaKey || event.altKey || typing(event.target)) return
    // A dialog is open: the keys belong to it.
    if (document.querySelector('[role="dialog"],[role="alertdialog"],[role="menu"]')) return
    if (event.key === '/') {
      event.preventDefault()
      palette = true
    } else if (event.key === '?') {
      help = true
    } else if (event.key === 'g') {
      pendingG = Date.now()
    } else if (Date.now() - pendingG < 1200) {
      const place = places.find((p) => p.key === event.key.toLowerCase())
      pendingG = 0
      if (place) {
        event.preventDefault()
        void goto(href(place.path))
      }
    }
  }
</script>

<svelte:window {onkeydown} />

<a
  href="#main"
  class="sr-only z-[70] rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:start-4 focus:top-3"
>
  {m.skip_to_content()}
</a>
<div class="min-h-dvh lg:grid lg:grid-cols-[260px_1fr] print:block">
  <aside class="stars sticky top-0 hidden h-dvh border-e bg-sidebar lg:block print:hidden">
    <Sidebar />
  </aside>

  <div class="flex min-w-0 flex-col">
    <header
      class="sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur-md sm:gap-3 sm:px-5 print:hidden"
    >
      <button
        type="button"
        class="inline-flex size-10 shrink-0 items-center max-md:size-11 justify-center rounded-md hover:bg-muted lg:hidden"
        onclick={() => (menu = true)}
        aria-label={m.open_menu()}
      >
        <Menu class="size-5" />
      </button>
      <WarehouseSwitcher class="min-w-0 max-sm:flex-1 sm:w-64" />
      <button
        type="button"
        onclick={() => (palette = true)}
        class="hidden h-10 min-w-0 flex-1 items-center gap-2.5 rounded-md border bg-card px-3 text-sm text-muted-foreground shadow-xs hover:border-primary/40 xl:flex xl:max-w-md"
        data-palette
      >
        <Search class="size-4 shrink-0" />
        <span class="truncate">{m.palette_placeholder()}</span>
        <span class="ms-auto flex gap-1"><span class="kbd">Ctrl</span><span class="kbd">K</span></span>
      </button>
      <div class="ms-auto flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          class="inline-flex size-10 items-center max-md:size-11 justify-center rounded-full border bg-card xl:hidden"
          onclick={() => (palette = true)}
          aria-label={m.palette_title()}
        >
          <Search class="size-[18px]" />
        </button>
        <span class="hidden sm:contents"><SyncStatus compact /></span>
        <LiveDot />
        <span class="hidden sm:contents"><LanguageSwitch /></span>
        <span class="hidden sm:contents"><ThemeToggle /></span>
        <UserMenu onshortcuts={() => (help = true)} />
      </div>
    </header>

    <main
      id="main"
      tabindex="-1"
      class="outline-none mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8 print:max-w-none print:p-0"
    >
      <Paper />
      {@render children()}
    </main>
  </div>
</div>

<Dialog.Root bind:open={menu}>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-50 bg-[oklch(0.2_0.03_210/0.42)] lg:hidden" />
    <Dialog.Content
      class="stars fixed inset-y-0 start-0 z-50 w-[min(300px,85vw)] border-e bg-sidebar shadow-2xl outline-none data-[state=open]:animate-in data-[state=open]:slide-in-from-left-8 rtl:data-[state=open]:slide-in-from-right-8 lg:hidden"
    >
      <Dialog.Title class="sr-only">{m.nav_label()}</Dialog.Title>
      <Sidebar onnavigate={() => (menu = false)} />
      <div class="absolute end-3 top-4 sm:hidden"><LanguageSwitch /></div>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>

<CommandPalette bind:open={palette} />
<Shortcuts bind:open={help} />
<Ask />
