<script lang="ts">
  import { onMount } from 'svelte'
  import { goto } from '$app/navigation'
  import { page } from '$app/state'
  import ArrowRight from '@lucide/svelte/icons/arrow-right'
  import ShieldCheck from '@lucide/svelte/icons/shield-check'
  import Boxes from '@lucide/svelte/icons/boxes'
  import ChartLine from '@lucide/svelte/icons/chart-line'
  import Smartphone from '@lucide/svelte/icons/smartphone'
  import LoaderCircle from '@lucide/svelte/icons/loader-circle'
  import StarMark from '$lib/components/StarMark.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import LanguageSwitch from '$lib/components/shell/LanguageSwitch.svelte'
  import ThemeToggle from '$lib/components/shell/ThemeToggle.svelte'
  import { safeNext } from '$lib/guard'
  import { href, locale } from '$lib/i18n'
  import { refusal, roleCan, roleLabel } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'
  import { ApiError, problemFrom } from '$lib/problem'
  import { session, type Role } from '$lib/session.svelte'
  import type { components } from '$lib/api/schema'

  type Accounts = components['schemas']['DemoAccountsBody']

  let accounts = $state<Accounts | null>(null)
  let busy = $state<string | null>(null)
  let email = $state('')
  let password = $state('')
  let failure = $state('')

  let unreachable = $state(false)

  const next = $derived(safeNext(page.url.searchParams.get('next')))

  async function load() {
    unreachable = false
    try {
      if (await session.restore()) return void goto(href(next), { replaceState: true })
      const response = await fetch('/api/demo/accounts')
      if (!response.ok) throw new ApiError(await problemFrom(response))
      accounts = await response.json()
    } catch {
      unreachable = true
    }
  }
  onMount(load)

  async function enter(run: () => Promise<void>, what: string) {
    busy = what
    failure = ''
    try {
      await run()
      await goto(href(next), { replaceState: true })
    } catch (error) {
      if (error instanceof ApiError) {
        const { title, detail } = refusal(error, locale())
        failure = [title, detail].filter(Boolean).join(' ')
      } else failure = m.err_offline()
    } finally {
      busy = null
    }
  }

  const roleOrder: Role[] = ['manager', 'staff', 'admin', 'viewer']
  const accent: Record<string, string> = {
    admin: 'from-accent/25',
    manager: 'from-primary/25',
    staff: 'from-success/25',
    viewer: 'from-info/20',
  }
</script>

<svelte:head><title>{m.sign_in_title()} · {m.the_system()}</title></svelte:head>

<div class="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
  <section
    class="stars relative hidden overflow-hidden bg-primary text-primary-foreground lg:flex lg:flex-col lg:justify-between lg:p-12 dark:border-e dark:bg-primary-soft dark:text-foreground"
  >
    <div class="flex items-center gap-3">
      <StarMark
        class="size-11 [&_rect:first-child]:fill-primary-foreground/10 dark:[&_rect:first-child]:fill-foreground/10"
      />
      <span class="text-xl font-semibold tracking-tight">{m.the_system()}</span>
    </div>
    <div class="max-w-lg">
      <p class="text-[13px] font-medium tracking-wide text-accent-soft uppercase dark:text-accent">
        {m.company()}
      </p>
      <h2 class="mt-3 text-4xl leading-tight font-semibold tracking-tight text-balance">{m.hero_title()}</h2>
      <p class="mt-4 text-base leading-relaxed opacity-85">{m.hero_text()}</p>
      <ul class="mt-8 space-y-4 text-[15px]">
        <li class="flex gap-3">
          <Boxes class="mt-0.5 size-5 shrink-0 text-accent" />{m.hero_point_ledger()}
        </li>
        <li class="flex gap-3">
          <ChartLine class="mt-0.5 size-5 shrink-0 text-accent" />{m.hero_point_forecast()}
        </li>
        <li class="flex gap-3">
          <Smartphone class="mt-0.5 size-5 shrink-0 text-accent" />{m.hero_point_phone()}
        </li>
      </ul>
    </div>
    <p class="max-w-lg text-[13px] leading-relaxed opacity-90">{m.fictional_long()}</p>
    <svg
      class="pointer-events-none absolute -end-24 -bottom-24 size-[420px] opacity-[0.12]"
      viewBox="-50 -50 100 100"
      aria-hidden="true"
    >
      <g fill="none" stroke="currentColor" stroke-width="1.2">
        {#each [44, 34, 24, 14] as size (size)}
          <rect x={-size / 2} y={-size / 2} width={size} height={size} />
          <rect x={-size / 2} y={-size / 2} width={size} height={size} transform="rotate(45)" />
        {/each}
      </g>
    </svg>
  </section>

  <section class="flex flex-col px-5 py-6 sm:px-10">
    <div class="flex items-center justify-between gap-3">
      <div class="flex items-center gap-2.5 lg:invisible">
        <StarMark class="size-9" />
        <span class="text-lg font-semibold">{m.the_system()}</span>
      </div>
      <div class="flex items-center gap-2"><LanguageSwitch /><ThemeToggle /></div>
    </div>

    <div class="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
      <h1 class="text-3xl font-semibold tracking-tight">{m.sign_in_title()}</h1>
      <p class="mt-2 text-sm text-muted-foreground">{m.sign_in_text()}</p>

      {#if accounts?.enabled}
        <div class="mt-7 grid gap-3" data-demo-accounts>
          {#each roleOrder
            .map((role) => accounts?.accounts.find((a) => a.role === role))
            .filter((a) => a !== undefined) as account (account.role)}
            <button
              type="button"
              data-role={account.role}
              disabled={busy !== null}
              onclick={() => enter(() => session.demo(account.role as Role), account.role)}
              class="group relative flex items-center gap-4 overflow-hidden rounded-xl border bg-gradient-to-br {accent[
                account.role
              ]} to-card to-60% p-4 text-start shadow-soft transition hover:-translate-y-0.5 hover:border-primary/40 disabled:opacity-60 motion-reduce:hover:translate-y-0"
            >
              <span
                class="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-card text-sm font-semibold ring-1 ring-border"
                aria-hidden="true"
              >
                {account.name
                  .split(' ')
                  .map((p) => p[0])
                  .join('')}
              </span>
              <span class="min-w-0 flex-1">
                <span class="flex flex-wrap items-baseline gap-x-2">
                  <span class="font-semibold">{roleLabel(account.role)}</span>
                  <span class="text-[13px] text-muted-foreground">{account.name}</span>
                </span>
                <span class="mt-0.5 block text-[13px] leading-snug text-muted-foreground">
                  {roleCan(account.role)}
                </span>
              </span>
              {#if busy === account.role}
                <LoaderCircle class="size-5 animate-spin text-primary" />
              {:else}
                <ArrowRight
                  class="size-5 text-muted-foreground transition group-hover:text-primary rtl:rotate-180"
                />
              {/if}
            </button>
          {/each}
        </div>
        <p class="mt-3 flex items-center gap-2 text-[13px] text-muted-foreground">
          <ShieldCheck class="size-4" />{m.demo_note()}
        </p>
      {:else if unreachable}
        <div class="mt-7 rounded-xl border bg-card p-5" role="alert" data-unreachable>
          <p class="font-medium">{m.err_unreachable()}</p>
          <p class="mt-1 text-sm text-muted-foreground">{m.sign_in_unreachable()}</p>
          <Button class="mt-4" variant="secondary" onclick={load}>{m.try_again()}</Button>
        </div>
      {:else if accounts === null}
        <div class="mt-7 grid gap-3" aria-hidden="true">
          {#each [1, 2, 3, 4] as i (i)}<div class="h-[76px] animate-pulse rounded-xl bg-muted"></div>{/each}
        </div>
      {/if}

      <details
        open={accounts !== null && !accounts.enabled}
        class="group mt-8 rounded-xl border bg-card p-4 open:shadow-soft"
      >
        <summary class="flex min-h-11 cursor-pointer items-center text-sm font-medium">
          {m.sign_in_email()}
        </summary>
        <form
          class="mt-3 grid gap-4"
          onsubmit={(event) => {
            event.preventDefault()
            void enter(() => session.signIn(email, password), 'email')
          }}
        >
          <label class="field">
            <span>{m.email()}</span>
            <input
              class="input max-md:h-12"
              type="email"
              autocomplete="username"
              required
              bind:value={email}
              dir="ltr"
            />
          </label>
          <label class="field">
            <span>{m.password()}</span>
            <input
              class="input max-md:h-12"
              type="password"
              autocomplete="current-password"
              required
              bind:value={password}
              dir="ltr"
            />
          </label>
          <Button type="submit" disabled={busy !== null}>{m.sign_in()}</Button>
        </form>
      </details>

      {#if failure}<p class="mt-4 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
          {failure}
        </p>{/if}
    </div>
    <p class="text-center text-[13px] text-muted-foreground lg:hidden">{m.fictional_note()}</p>
  </section>
</div>
