<script lang="ts">
  import '../app.css'
  import { ModeWatcher, mode } from 'mode-watcher'
  import { Toaster } from 'svelte-sonner'
  import { BitsConfig, Tooltip } from 'bits-ui'
  import StarMark from '$lib/components/StarMark.svelte'
  import { locale } from '$lib/i18n'
  import { m } from '$lib/paraglide/messages'
  import { status } from '$lib/status.svelte'

  let { children } = $props()
  const rtl = locale() === 'ar'
</script>

<ModeWatcher disableHeadScriptInjection />
<!-- What floats above the page (menus, explanations) does not take its direction from the document. -->
<BitsConfig dir={rtl ? 'rtl' : 'ltr'}>
  <Tooltip.Provider delayDuration={300}>
    {@render children()}
  </Tooltip.Provider>
</BitsConfig>
<Toaster
  position={rtl ? 'bottom-left' : 'bottom-right'}
  dir={rtl ? 'rtl' : 'ltr'}
  theme={mode.current === 'dark' ? 'dark' : 'light'}
  richColors
  closeButton
  toastOptions={{ class: 'font-sans' }}
/>

{#if status.warming > 0}
  <div
    class="fixed inset-0 z-[60] grid place-items-center bg-background/90 p-6 backdrop-blur"
    role="status"
    data-warming
  >
    <div class="max-w-sm text-center">
      <StarMark class="mx-auto size-14 animate-pulse motion-reduce:animate-none" />
      <p class="mt-5 text-lg font-semibold">{m.warming_title()}</p>
      <p class="mt-2 text-sm text-muted-foreground">{m.warming_text()}</p>
    </div>
  </div>
{/if}
