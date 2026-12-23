<script lang="ts">
  import { onMount } from 'svelte'
  import { afterNavigate, goto, preloadCode } from '$app/navigation'
  import { page } from '$app/state'
  import ArrowLeft from '@lucide/svelte/icons/arrow-left'
  import ClipboardCheck from '@lucide/svelte/icons/clipboard-check'
  import Monitor from '@lucide/svelte/icons/monitor'
  import PackageCheck from '@lucide/svelte/icons/package-check'
  import ScanSearch from '@lucide/svelte/icons/scan-search'
  import ShoppingCart from '@lucide/svelte/icons/shopping-cart'
  import StarMark from '$lib/components/StarMark.svelte'
  import LanguageSwitch from '$lib/components/shell/LanguageSwitch.svelte'
  import LiveDot from '$lib/components/shell/LiveDot.svelte'
  import SessionGuard from '$lib/components/shell/SessionGuard.svelte'
  import SyncStatus from '$lib/components/shell/SyncStatus.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import { catalog } from '$lib/catalog.svelte'
  import { href, nameOf, plain } from '$lib/i18n'
  import { live, refetchSoon } from '$lib/live.svelte'
  import { m } from '$lib/paraglide/messages'
  import { prefs } from '$lib/prefs.svelte'
  import { sync } from '$lib/sync.svelte'
  import { cn } from '$lib/utils'

  let { children } = $props()

  const here = $derived(plain(page.url.pathname))
  const tabs = [
    { path: '/m/receive', label: () => m.m_receive(), icon: PackageCheck },
    { path: '/m/pick', label: () => m.m_pick(), icon: ShoppingCart },
    { path: '/m/count', label: () => m.m_count(), icon: ClipboardCheck },
    { path: '/m/lookup', label: () => m.m_lookup(), icon: ScanSearch },
  ]

  function choose(warehouse: number) {
    prefs.phone = warehouse
    // An order or count belongs to its warehouse: another one means going back to the list.
    if (prefs.document !== null) void goto(href(here))
    else refetchSoon(0)
  }

  /** At a desk the phone scrolls inside its frame, so a new screen has to start at its top here. */
  let phone: HTMLElement | undefined
  afterNavigate(({ type }) => {
    if (type !== 'enter' && type !== 'popstate') phone?.scrollTo({ top: 0 })
  })

  onMount(() => {
    sync.start()
    live.start()
    // The code of every screen is here before the connection goes.
    for (const path of ['/m', ...tabs.map((tab) => tab.path)]) preloadCode(path).catch(() => {})
    return live.on(() => refetchSoon())
  })
</script>

<SessionGuard />
<div
  class="stars min-h-dvh bg-sidebar desk:flex desk:flex-row-reverse desk:items-center desk:justify-center desk:gap-16 desk:p-6"
>
  <div
    bind:this={phone}
    class="scroll-thin relative flex min-h-dvh flex-col bg-background desk:h-[min(860px,calc(100dvh-3rem))] desk:min-h-0 desk:w-[410px] desk:shrink-0 desk:overflow-y-auto desk:rounded-[2.25rem] desk:border-[10px] desk:border-foreground desk:shadow-2xl dark:desk:border-border"
    data-phone
  >
    <header class="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
      <div class="mx-auto max-w-xl">
        <div class="flex h-14 items-center gap-2 px-3">
          {#if here === '/m'}
            <a
              href={href('/')}
              class="inline-flex size-11 items-center justify-center rounded-lg hover:bg-muted"
              aria-label={m.m_desktop()}
            >
              <Monitor class="size-5" />
            </a>
          {:else}
            <a
              href={href('/m')}
              class="inline-flex size-11 items-center justify-center rounded-lg hover:bg-muted"
              aria-label={m.m_home()}
            >
              <ArrowLeft class="size-5 rtl:rotate-180" />
            </a>
          {/if}
          <a href={href('/m')} class="flex min-h-11 min-w-0 items-center gap-2">
            <StarMark class="size-7" />
            <span class="truncate font-semibold">{m.the_system()}</span>
          </a>
          <div class="ms-auto flex items-center gap-1.5">
            <LiveDot />
            <LanguageSwitch />
          </div>
        </div>
        <div class="flex items-center gap-2 px-3 pb-2">
          <label class="min-w-0 flex-1">
            <span class="sr-only">{m.warehouse()}</span>
            <select
              class="input h-11"
              value={String(prefs.document ?? prefs.phone)}
              onchange={(e) => choose(Number(e.currentTarget.value))}
              data-phone-warehouse
            >
              {#each catalog.warehouses as w (w.id)}<option value={String(w.id)}>
                  {w.code} · {nameOf(w)}
                </option>{/each}
            </select>
          </label>
        </div>
        <div class="px-3 pb-3"><SyncStatus /></div>
      </div>
    </header>

    <main id="main" class="mx-auto w-full max-w-xl flex-1 px-3 pt-4 pb-10">
      {@render children()}
    </main>

    <nav
      class="sticky bottom-0 z-30 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
      aria-label={m.m_nav()}
    >
      <ul class="mx-auto grid max-w-xl grid-cols-4">
        {#each tabs as tab (tab.path)}
          {const Icon = $derived(tab.icon)}
          <li>
            <a
              href={href(tab.path)}
              aria-current={here.startsWith(tab.path) ? 'page' : undefined}
              class={cn(
                'flex min-h-16 flex-col items-center justify-center gap-1 text-[13px] font-medium',
                here.startsWith(tab.path) ? 'text-primary' : 'text-muted-foreground',
              )}
            >
              <Icon class="size-5" />
              {tab.label()}
            </a>
          </li>
        {/each}
      </ul>
    </nav>
  </div>
  <aside class="hidden w-72 text-sm leading-relaxed desk:block" aria-label={m.nav_phone()}>
    <StarMark class="size-11" />
    <p class="mt-5 text-2xl leading-tight font-semibold tracking-tight">{m.m_about()}</p>
    <p class="mt-3 text-muted-foreground">{m.m_about_text()}</p>
    <p class="mt-3 text-muted-foreground">{m.m_about_offline()}</p>
    <Button class="mt-6" variant="secondary" href={href('/')}><Monitor />{m.m_desktop()}</Button>
  </aside>
</div>
