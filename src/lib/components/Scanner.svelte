<script lang="ts">
  import { onMount } from 'svelte'
  import Camera from '@lucide/svelte/icons/camera'
  import CameraOff from '@lucide/svelte/icons/camera-off'
  import Keyboard from '@lucide/svelte/icons/keyboard'
  import ScanLine from '@lucide/svelte/icons/scan-line'
  import Button from '$lib/components/ui/Button.svelte'
  import { normalizeScan } from '$lib/gtin'
  import { m } from '$lib/paraglide/messages'
  import { createDetector, type Detector } from '$lib/scan/camera'
  import { createWedge } from '$lib/scan/wedge'

  /**
   * Three ways to give a code: the camera, typing it, or a keyboard-wedge scanner (a handheld that types the code
   * and presses Enter). All three end in `onscan` with the code cleaned up (GS1 prefixes, UPC-A as GTIN-13).
   */
  let {
    onscan,
    label = m.scan_label(),
    placeholder = m.scan_placeholder(),
    id = 'scan',
  }: { onscan: (code: string) => void; label?: string; placeholder?: string; id?: string } = $props()

  let typed = $state('')
  let camera = $state(false)
  let starting = $state(false)
  let problem = $state('')
  let video = $state<HTMLVideoElement | null>(null)
  let stream: MediaStream | null = null
  let detector: Detector | null = null
  let frame = 0
  let gone = false
  let last = { code: '', at: 0 }

  function give(raw: string) {
    const code = normalizeScan(raw)
    if (!code) return
    const now = Date.now()
    if (code === last.code && now - last.at < 1500) return
    last = { code, at: now }
    navigator.vibrate?.(40)
    onscan(code)
  }

  function submit(event: SubmitEvent) {
    event.preventDefault()
    give(typed)
    typed = ''
  }

  async function start() {
    problem = ''
    starting = true
    try {
      const opened = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      })
      // The person may have left while the browser asked for permission; the light must not stay on.
      if (gone) return opened.getTracks().forEach((t) => t.stop())
      stream = opened
      detector ??= await createDetector()
      if (gone) return stop()
      camera = true
    } catch {
      problem = m.camera_failed()
      stop()
    } finally {
      starting = false
    }
  }

  function stop() {
    camera = false
    cancelAnimationFrame(frame)
    stream?.getTracks().forEach((t) => t.stop())
    stream = null
  }

  $effect(() => {
    if (!camera || !video || !stream) return
    const element = video
    element.srcObject = stream
    void element.play().catch(() => {})
    const canvas = document.createElement('canvas')
    let busy = false
    let next = 0
    const tick = (time: number) => {
      frame = requestAnimationFrame(tick)
      if (busy || time < next || element.readyState < 2 || !detector) return
      next = time + 250
      const scale = Math.min(1, 720 / (element.videoWidth || 720))
      canvas.width = Math.round(element.videoWidth * scale)
      canvas.height = Math.round(element.videoHeight * scale)
      canvas
        .getContext('2d', { willReadFrequently: true })
        ?.drawImage(element, 0, 0, canvas.width, canvas.height)
      busy = true
      detector
        .detect(canvas)
        .then((codes) => codes[0] && give(codes[0]))
        .catch(() => {})
        .finally(() => (busy = false))
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  })

  onMount(() => {
    const wedge = createWedge(give)
    const key = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)))
        return
      if (wedge.key(event.key, event.timeStamp)) event.preventDefault()
    }
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('keydown', key)
      gone = true
      stop()
    }
  })
</script>

<div class="grid gap-3" data-scanner>
  {#if camera}
    <div class="relative overflow-hidden rounded-2xl bg-black">
      <video bind:this={video} class="aspect-[4/3] w-full object-cover" playsinline muted></video>
      <div
        class="pointer-events-none absolute inset-x-8 top-1/2 h-24 -translate-y-1/2 rounded-xl border-2 border-white/80 shadow-[0_0_0_200vmax_rgb(0_0_0/0.35)]"
      >
        <ScanLine class="absolute inset-x-0 top-1/2 mx-auto size-8 -translate-y-1/2 text-white/80" />
      </div>
      <p class="absolute inset-x-0 bottom-2 text-center text-[13px] text-white/90">{m.camera_hint()}</p>
    </div>
  {/if}
  <form class="flex gap-2" onsubmit={submit}>
    <label class="relative min-w-0 flex-1">
      <span class="sr-only">{label}</span>
      <Keyboard
        class="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
      />
      <input
        {id}
        class="input h-12 ps-10 text-base"
        bind:value={typed}
        {placeholder}
        autocomplete="off"
        autocapitalize="characters"
        enterkeyhint="go"
        data-scan-input
      />
    </label>
    <Button type="submit" size="lg" disabled={!typed.trim()} aria-label={m.scan_go()}>{m.scan_go()}</Button>
  </form>
  <Button
    variant={camera ? 'secondary' : 'soft'}
    size="lg"
    disabled={starting}
    onclick={() => (camera ? stop() : start())}
    data-camera
  >
    {#if camera}<CameraOff />{m.camera_stop()}{:else}<Camera />{m.camera_start()}{/if}
  </Button>
  {#if problem}<p class="text-sm text-danger" role="alert">{problem}</p>{/if}
</div>
