<script lang="ts">
  import { page } from '$app/state'
  import Smartphone from '@lucide/svelte/icons/smartphone'
  import StarMark from '$lib/components/StarMark.svelte'
  import { href, plain } from '$lib/i18n'
  import { placeOf, visibleGroups } from '$lib/nav'
  import { m } from '$lib/paraglide/messages'
  import { cn } from '$lib/utils'

  let { onnavigate }: { onnavigate?: () => void } = $props()
  const current = $derived(placeOf(plain(page.url.pathname))?.path)
  const visible = $derived(visibleGroups())
</script>

<nav class="flex h-full flex-col gap-1 overflow-y-auto px-3 pt-4 pb-3 scroll-thin" aria-label={m.nav_label()}>
  <a href={href('/')} class="mb-3 flex items-center gap-3 rounded-lg px-2 py-1" onclick={onnavigate}>
    <StarMark />
    <span class="leading-tight">
      <span class="block text-[17px] font-semibold tracking-tight">{m.the_system()}</span>
      <span class="block text-[13px] text-muted-foreground">{m.company_short()}</span>
    </span>
  </a>
  {#each visible as group (group.label())}
    <div class="mt-1.5 mb-0.5 px-2 text-[13px] short:mt-1 short:mb-0 font-medium text-muted-foreground/90">
      {group.label()}
    </div>
    <ul class="space-y-0.5">
      {#each group.places as place (place.path)}
        {const Icon = $derived(place.icon)}
        <li>
          <a
            href={href(place.path)}
            onclick={onnavigate}
            aria-current={current === place.path ? 'page' : undefined}
            class={cn(
              'flex h-11 items-center gap-3 rounded-lg px-2.5 text-sm font-medium text-foreground/75 transition-colors hover:bg-card hover:text-foreground lg:h-9 short:h-8',
              current === place.path &&
                'bg-card text-foreground shadow-soft ring-1 ring-border [&_svg]:text-primary',
            )}
          >
            <Icon class="size-[18px] shrink-0 text-foreground/55" />
            <span class="truncate">{place.label()}</span>
          </a>
        </li>
      {/each}
    </ul>
  {/each}
  <div class="mt-auto pt-4 short:pt-2">
    <a
      href={href('/m')}
      onclick={onnavigate}
      class="flex min-h-11 items-center gap-3 rounded-xl border border-dashed border-primary/35 bg-primary-soft/60 px-3 py-2.5 text-sm text-primary-strong transition-colors hover:bg-primary-soft dark:text-primary"
    >
      <Smartphone class="size-[18px] shrink-0" />
      <span class="leading-tight">
        <span class="block font-medium">{m.nav_phone()}</span>
        <span class="block text-[13px] opacity-80 [@media(max-height:960px)]:hidden">
          {m.nav_phone_hint()}
        </span>
      </span>
    </a>
    <p class="mt-3 px-1 text-[13px] leading-snug short:mt-2 text-muted-foreground">
      {m.fictional_note()}
    </p>
  </div>
</nav>
