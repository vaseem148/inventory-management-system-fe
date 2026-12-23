<script lang="ts">
  import { flushSync } from 'svelte'
  import StarMark from '$lib/components/StarMark.svelte'
  import { when } from '$lib/format'
  import { locale } from '$lib/i18n'
  import { m } from '$lib/paraglide/messages'
  import { session } from '$lib/session.svelte'

  /** The head of a printed page: whose it is, when it was printed and by whom. The screen does not show it. */
  let printed = $state('')

  function before() {
    // The button waits in window.print() until the page is on its way, so this cannot wait for the next update.
    flushSync(() => (printed = when(new Date().toISOString(), locale())))
    // A chart is as wide as the screen that it was drawn for. With a view box it shrinks to the sheet.
    for (const svg of document.querySelectorAll<SVGSVGElement>('main svg[width][height]:not([viewBox])')) {
      svg.setAttribute('viewBox', `0 0 ${svg.getAttribute('width')} ${svg.getAttribute('height')}`)
      svg.dataset.paper = ''
    }
  }
  function after() {
    for (const svg of document.querySelectorAll<SVGSVGElement>('svg[data-paper]')) {
      svg.removeAttribute('viewBox')
      delete svg.dataset.paper
    }
  }
</script>

<svelte:window onbeforeprint={before} onafterprint={after} />

<div class="mb-6 hidden items-center justify-between gap-4 border-b pb-4 print:flex" data-paper-head>
  <p class="flex items-center gap-3 text-lg font-semibold"><StarMark class="size-9" />{m.company()}</p>
  <p class="text-end text-[13px] text-muted-foreground">
    {m.printed({ when: printed, name: session.user?.name ?? '' })}
  </p>
</div>
