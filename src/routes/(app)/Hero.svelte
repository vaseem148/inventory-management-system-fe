<script lang="ts">
  import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right'
  import CalendarClock from '@lucide/svelte/icons/calendar-clock'
  import Check from '@lucide/svelte/icons/check'
  import ClipboardCheck from '@lucide/svelte/icons/clipboard-check'
  import Coins from '@lucide/svelte/icons/coins'
  import PackageMinus from '@lucide/svelte/icons/package-minus'
  import ShoppingCart from '@lucide/svelte/icons/shopping-cart'
  import Smartphone from '@lucide/svelte/icons/smartphone'
  import Sparkles from '@lucide/svelte/icons/sparkles'
  import Button from '$lib/components/ui/Button.svelte'
  import type { Schemas } from '$lib/api/client'
  import { catalog } from '$lib/catalog.svelte'
  import { number, tag } from '$lib/format'
  import { href, locale, nameOf } from '$lib/i18n'
  import { m } from '$lib/paraglide/messages'
  import { prefs } from '$lib/prefs.svelte'
  import { session } from '$lib/session.svelte'

  /** The numbers once they are there; `failed` when they will not come. */
  let { dashboard, failed }: { dashboard?: Schemas['Dashboard']; failed: boolean } = $props()

  const l = locale()
  const now = new Date()
  const hour = Number(
    new Intl.DateTimeFormat('en', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Dubai' }).format(now),
  )
  const today = new Intl.DateTimeFormat(tag(l), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'Asia/Dubai',
  }).format(now)
  const greeting = hour < 12 ? m.greet_morning : hour < 17 ? m.greet_afternoon : m.greet_evening
  const title = $derived(greeting({ name: session.user?.name.split(' ')[0] ?? '' }))
  /** The button in front is for what the person is there to do: buying, the floor, or reading. */
  const buyer = $derived(session.can('admin', 'manager'))
  const scope = $derived(catalog.warehouse(prefs.warehouse))

  const tiles = $derived([
    {
      to: '/replenishment',
      label: m.today_reorder(),
      count: dashboard?.belowReorderCount,
      icon: PackageMinus,
    },
    {
      to: '/counts',
      label: m.today_approve(),
      count: dashboard?.documents.awaitingApproval,
      icon: ClipboardCheck,
    },
    {
      to: '/reports/expiry',
      label: m.today_expiring(),
      count: dashboard?.expiringCount,
      icon: CalendarClock,
    },
    { to: '/orders', label: m.today_picks(), count: dashboard?.documents.openPicks, icon: ShoppingCart },
  ])
</script>

<svelte:head><title>{title} · {m.the_system()}</title></svelte:head>

<section
  class="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary-strong to-primary p-5 text-primary-foreground shadow-soft sm:p-7 dark:border dark:from-primary-soft dark:to-card dark:text-foreground"
  data-hero
>
  <svg
    class="pointer-events-none absolute -end-16 -top-24 size-80 opacity-[0.13]"
    viewBox="-50 -50 100 100"
    aria-hidden="true"
  >
    <g fill="none" stroke="currentColor" stroke-width="1">
      {#each [60, 48, 36, 24, 12] as size (size)}
        <rect x={-size / 2} y={-size / 2} width={size} height={size} />
        <rect x={-size / 2} y={-size / 2} width={size} height={size} transform="rotate(45)" />
      {/each}
    </g>
  </svg>

  <div class="relative flex flex-wrap items-end justify-between gap-4">
    <div class="min-w-0">
      <p class="text-sm opacity-85">{today}</p>
      <h1 class="mt-1 text-2xl font-semibold tracking-tight text-balance sm:text-[32px] sm:leading-tight">
        {title}
      </h1>
      <p class="mt-1.5 text-sm opacity-85">
        {scope ? m.dash_scope_one({ name: nameOf(scope) }) : m.dash_scope_all()}
      </p>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      {#if buyer}
        <Button
          href={href('/m')}
          class="border border-current/25 bg-transparent text-current shadow-none hover:bg-current/10"
        >
          <Smartphone />{m.nav_phone()}
        </Button>
        <Button variant="accent" href={href('/replenishment')}>
          <Sparkles />{m.dash_replenish()}
        </Button>
      {:else if session.can('staff')}
        <Button variant="accent" href={href('/m')}><Smartphone />{m.nav_phone()}</Button>
      {:else}
        <Button variant="accent" href={href('/reports/valuation')}><Coins />{m.nav_valuation()}</Button>
      {/if}
    </div>
  </div>

  <h2 class="relative mt-6 mb-2.5 text-[13px] font-medium opacity-85">{m.dash_today()}</h2>
  <ul class="relative grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
    {#each tiles as tile (tile.to)}
      {const Icon = $derived(tile.count === 0 ? Check : tile.icon)}
      <li>
        <a
          href={href(tile.to)}
          class="group relative flex h-full flex-col gap-2 rounded-xl border border-current/15 bg-current/8 p-3.5 transition-colors outline-offset-2 hover:bg-current/15 focus-visible:outline-current sm:flex-row sm:items-center sm:gap-3.5"
          data-today={tile.to}
        >
          <span
            class="inline-flex size-10 shrink-0 items-center justify-center rounded-lg {tile.count
              ? 'bg-accent text-accent-foreground'
              : 'bg-current/10'}"
          >
            <Icon class="size-5" />
          </span>
          <span class="min-w-0 flex-1">
            {#if tile.count === undefined && !failed}
              <span class="my-1 block h-6 w-10 animate-pulse rounded bg-current/20"></span>
            {:else}
              <span class="num block text-2xl leading-8 font-semibold tracking-tight">
                {number(tile.count, l)}
              </span>
            {/if}
            <span class="block text-[13px] leading-snug opacity-90 group-hover:opacity-100">
              {tile.label}
            </span>
          </span>
          <ArrowUpRight
            class="absolute end-3 top-3 size-4 opacity-50 transition group-hover:opacity-100 rtl:-scale-x-100"
          />
        </a>
      </li>
    {/each}
  </ul>
</section>
