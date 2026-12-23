<script lang="ts">
  import ClipboardCheck from '@lucide/svelte/icons/clipboard-check'
  import PackageCheck from '@lucide/svelte/icons/package-check'
  import ScanSearch from '@lucide/svelte/icons/scan-search'
  import ShoppingCart from '@lucide/svelte/icons/shopping-cart'
  import { href } from '$lib/i18n'
  import { m } from '$lib/paraglide/messages'
  import { session } from '$lib/session.svelte'
  import { roleLabel } from '$lib/labels'

  let { data } = $props()

  let counts = $state<{ picks?: number; receipts?: number; counts?: number }>({})
  $effect(() => {
    void data.picks.then((n) => (counts.picks = n))
    void data.receipts.then((n) => (counts.receipts = n))
    void data.counts.then((n) => (counts.counts = n))
  })

  const tiles = $derived([
    {
      path: '/m/pick',
      label: m.m_pick(),
      hint: counts.picks === undefined ? '' : m.m_pick_hint({ count: counts.picks }),
      icon: ShoppingCart,
      tone: 'bg-accent-soft text-accent-foreground dark:text-accent',
    },
    {
      path: '/m/receive',
      label: m.m_receive(),
      hint: counts.receipts === undefined ? '' : m.m_receive_hint({ count: counts.receipts }),
      icon: PackageCheck,
      tone: 'bg-primary-soft text-primary-strong dark:text-primary',
    },
    {
      path: '/m/count',
      label: m.m_count(),
      hint: counts.counts === undefined ? '' : m.m_count_hint({ count: counts.counts }),
      icon: ClipboardCheck,
      tone: 'bg-info-soft text-info',
    },
    {
      path: '/m/lookup',
      label: m.m_lookup(),
      hint: m.m_lookup_hint(),
      icon: ScanSearch,
      tone: 'bg-muted text-foreground',
    },
  ])
</script>

<svelte:head><title>{m.nav_phone()} · {m.the_system()}</title></svelte:head>

<h1 class="text-2xl font-semibold tracking-tight">
  {m.m_title({ name: session.user?.name.split(' ')[0] ?? '' })}
</h1>
<p class="mt-1 text-sm text-muted-foreground">
  {session.user ? roleLabel(session.user.role) : ''} · {m.m_subtitle()}
</p>

<ul class="mt-5 grid grid-cols-2 gap-3">
  {#each tiles as tile (tile.path)}
    {const Icon = $derived(tile.icon)}
    <li>
      <a
        href={href(tile.path)}
        class="flex h-full min-h-36 flex-col justify-between gap-3 rounded-2xl border bg-card p-4 shadow-soft active:scale-[0.98]"
        data-tile={tile.path}
      >
        <span class="inline-flex size-11 items-center justify-center rounded-xl {tile.tone}">
          <Icon class="size-6" />
        </span>
        <span>
          <span class="block text-lg font-semibold">{tile.label}</span>
          <span class="block min-h-5 text-[13px] text-muted-foreground">{tile.hint}</span>
        </span>
      </a>
    </li>
  {/each}
</ul>

<p class="mt-6 text-[13px] text-muted-foreground">{m.m_offline_note()}</p>
