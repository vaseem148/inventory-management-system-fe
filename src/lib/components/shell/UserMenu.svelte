<script lang="ts">
  import { DropdownMenu } from 'bits-ui'
  import { goto } from '$app/navigation'
  import { toast } from 'svelte-sonner'
  import LogOut from '@lucide/svelte/icons/log-out'
  import Smartphone from '@lucide/svelte/icons/smartphone'
  import Keyboard from '@lucide/svelte/icons/keyboard'
  import ChevronDown from '@lucide/svelte/icons/chevron-down'
  import Moon from '@lucide/svelte/icons/moon'
  import Sun from '@lucide/svelte/icons/sun'
  import { mode, setMode } from 'mode-watcher'
  import { href } from '$lib/i18n'
  import { m } from '$lib/paraglide/messages'
  import { session } from '$lib/session.svelte'
  import { roleLabel } from '$lib/labels'

  let { onshortcuts }: { onshortcuts: () => void } = $props()
  const dark = $derived(mode.current === 'dark')
  const initials = $derived(
    (session.user?.name ?? '?')
      .split(' ')
      .map((p) => p[0])
      .slice(0, 2)
      .join(''),
  )

  async function signOut() {
    try {
      await session.signOut()
    } catch {
      toast.error(m.sign_out_failed(), { description: m.sign_out_failed_hint() })
    }
  }
</script>

<DropdownMenu.Root>
  <DropdownMenu.Trigger
    class="inline-flex h-10 items-center justify-center gap-2 rounded-full border bg-card ps-1 pe-2.5 text-sm hover:bg-muted max-md:h-11 max-sm:w-11 max-sm:p-0"
    aria-label={m.account_menu()}
    data-user-menu
  >
    <span
      class="inline-flex size-8 items-center justify-center rounded-full bg-primary text-[13px] font-semibold text-primary-foreground"
      aria-hidden="true"
    >
      {initials}
    </span>
    <span class="hidden max-w-32 truncate font-medium min-[1400px]:inline">{session.user?.name}</span>
    <ChevronDown class="size-4 text-muted-foreground max-sm:hidden" />
  </DropdownMenu.Trigger>
  <DropdownMenu.Portal>
    <DropdownMenu.Content
      align="end"
      sideOffset={8}
      class="z-50 w-64 rounded-xl border bg-popover p-1.5 text-sm shadow-xl data-[state=open]:animate-in data-[state=open]:fade-in-0"
    >
      <div class="px-2.5 py-2">
        <p class="font-medium">{session.user?.name}</p>
        <p class="truncate text-[13px] text-muted-foreground">{session.user?.email}</p>
        <p
          class="mt-1.5 inline-flex rounded-full bg-primary-soft px-2 py-0.5 text-[13px] font-medium text-primary-strong dark:text-primary"
        >
          {session.user ? roleLabel(session.user.role) : ''}
        </p>
      </div>
      <DropdownMenu.Separator class="my-1 h-px bg-border" />
      <DropdownMenu.Item
        class="flex h-10 cursor-pointer items-center max-md:h-11 gap-2.5 rounded-md px-2.5 outline-none data-highlighted:bg-muted"
        onSelect={() => goto(href('/m'))}
      >
        <Smartphone class="size-4 text-muted-foreground" />{m.nav_phone()}
      </DropdownMenu.Item>
      <DropdownMenu.Item
        class="flex h-10 cursor-pointer items-center max-md:h-11 gap-2.5 rounded-md px-2.5 outline-none data-highlighted:bg-muted"
        onSelect={onshortcuts}
      >
        <Keyboard class="size-4 text-muted-foreground" />{m.shortcuts()}
      </DropdownMenu.Item>
      <!-- The top bar of a phone has no room for the theme button. -->
      <DropdownMenu.Item
        class="flex h-11 cursor-pointer items-center gap-2.5 rounded-md px-2.5 outline-none data-highlighted:bg-muted sm:hidden"
        onSelect={() => setMode(dark ? 'light' : 'dark')}
      >
        {#if dark}<Sun class="size-4 text-muted-foreground" />{m.theme_light()}{:else}<Moon
            class="size-4 text-muted-foreground"
          />{m.theme_dark()}{/if}
      </DropdownMenu.Item>
      <DropdownMenu.Separator class="my-1 h-px bg-border" />
      <DropdownMenu.Item
        class="flex h-10 cursor-pointer items-center max-md:h-11 gap-2.5 rounded-md px-2.5 text-danger outline-none data-highlighted:bg-danger-soft"
        onSelect={signOut}
      >
        <LogOut class="size-4" />{m.sign_out()}
      </DropdownMenu.Item>
    </DropdownMenu.Content>
  </DropdownMenu.Portal>
</DropdownMenu.Root>
