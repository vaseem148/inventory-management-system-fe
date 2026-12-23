<script lang="ts" module>
  /** A day of history: what customers ordered (a) and what the model fitted (f). */
  export interface PastPoint {
    d: string
    a: number
    f?: number
  }
  /** A day ahead: the forecast with its 80% and 95% intervals; e marks a Ramadan uplift. */
  export interface FuturePoint {
    d: string
    f: number
    lo80: number
    hi80: number
    lo95: number
    hi95: number
    e?: boolean
  }
  export type ForecastPoint = PastPoint | FuturePoint
</script>

<script lang="ts">
  import { Area, AnnotationLine, Axis, Chart, Highlight, Points, Spline, Svg, Tooltip } from 'layerchart'
  import { scaleLinear, scaleTime } from 'd3-scale'
  import { curveMonotoneX } from 'd3-shape'
  import { day, number } from '$lib/format'
  import { locale } from '$lib/i18n'
  import { m } from '$lib/paraglide/messages'

  let { points, title, days = 120 }: { points: ForecastPoint[]; title: string; days?: number } = $props()
  const l = locale()

  interface Row {
    date: Date
    actual: number | null
    fitted: number | null
    forecast: number | null
    lo80: number
    hi80: number
    lo95: number
    hi95: number
    event: boolean
    /** Where the pointer sits: the actual in the past, the forecast ahead. */
    value: number
  }

  const toDate = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00Z`)

  const rows = $derived.by(() => {
    const past = points.filter((p): p is PastPoint => 'a' in p).slice(-days)
    const future = points.filter((p): p is FuturePoint => !('a' in p))
    return [
      ...past.map((p): Row => ({
        date: toDate(p.d),
        actual: p.a,
        fitted: p.f ?? null,
        forecast: null,
        lo80: 0,
        hi80: 0,
        lo95: 0,
        hi95: 0,
        event: false,
        value: p.a,
      })),
      ...future.map((p): Row => ({
        date: toDate(p.d),
        actual: null,
        fitted: null,
        forecast: p.f,
        lo80: p.lo80,
        hi80: p.hi80,
        lo95: p.lo95,
        hi95: p.hi95,
        event: !!p.e,
        value: p.f,
      })),
    ]
  })
  const past = $derived(rows.filter((r) => r.actual !== null))
  // The forecast line starts at the last actual so the two read as one story.
  const ahead = $derived(rows.filter((r) => r.forecast !== null))
  const bridge = $derived(
    past.length ? [{ ...past[past.length - 1], forecast: past[past.length - 1].actual }, ...ahead] : ahead,
  )
  const events = $derived(ahead.filter((r) => r.event))
  // The scale follows the lines and gives the intervals a quarter more at the most. The intervals of a jumpy item
  // can be many times as high and would press the lines flat: they are cut at the top, the tooltip has the numbers.
  const top = $derived.by(() => {
    const lines = Math.max(1, ...rows.map((r) => Math.max(r.actual ?? 0, r.forecast ?? 0, r.fitted ?? 0)))
    const bands = Math.max(0, ...rows.map((r) => r.hi95))
    return scaleLinear()
      .domain([0, Math.min(Math.max(lines, bands), lines * 1.25)])
      .nice(5)
      .domain()[1]!
  })
  const bands = $derived(
    ahead.map((r) => ({ ...r, hi80: Math.min(r.hi80, top), hi95: Math.min(r.hi95, top) })),
  )
  const today = $derived(ahead[0]?.date)
</script>

<div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground" aria-hidden="true">
  <span class="inline-flex items-center gap-1.5">
    <span class="h-0.5 w-4 rounded bg-foreground/70"></span>{m.fc_actual()}
  </span>
  <span class="inline-flex items-center gap-1.5">
    <span class="h-0.5 w-4 rounded bg-chart-4"></span>{m.fc_fitted()}
  </span>
  <span class="inline-flex items-center gap-1.5">
    <span class="h-1 w-4 rounded bg-primary"></span>{m.fc_forecast()}
  </span>
  <span class="inline-flex items-center gap-1.5">
    <span class="h-2.5 w-4 rounded-sm bg-primary/35"></span>{m.fc_band80()}
  </span>
  <span class="inline-flex items-center gap-1.5">
    <span class="h-2.5 w-4 rounded-sm bg-primary/15"></span>{m.fc_band95()}
  </span>
  {#if events.length}
    <span class="inline-flex items-center gap-1.5">
      <span class="size-2 rounded-full bg-accent"></span>{m.fc_event()}
    </span>
  {/if}
</div>
<figure class="relative mt-2 min-h-72 w-full flex-1" dir="ltr" aria-label={title} data-forecast-chart>
  <div class="absolute inset-0">
    <Chart
      data={rows}
      x="date"
      xScale={scaleTime()}
      y="value"
      yDomain={[0, top]}
      padding={{ left: 40, bottom: 24, top: 8, right: 12 }}
      tooltipContext={{ mode: 'bisect-x' }}
    >
      <Svg>
        <Axis placement="left" grid rule ticks={4} format={(v: number) => number(v, l)} />
        <Axis placement="bottom" rule ticks={6} format={(d: Date) => day(d.toISOString(), l, 'short')} />
        <Area data={bands} x="date" y0="lo95" y1="hi95" curve={curveMonotoneX} class="fill-primary/15" />
        <Area data={bands} x="date" y0="lo80" y1="hi80" curve={curveMonotoneX} class="fill-primary/30" />
        <Spline
          data={past}
          x="date"
          y="fitted"
          curve={curveMonotoneX}
          class="fill-none stroke-chart-4 stroke-[1.5] opacity-70"
        />
        <Spline
          data={past}
          x="date"
          y="actual"
          curve={curveMonotoneX}
          class="fill-none stroke-foreground/65 stroke-[1.5]"
        />
        <Spline
          data={bridge}
          x="date"
          y="forecast"
          curve={curveMonotoneX}
          class="fill-none stroke-primary stroke-[2.5]"
        />
        {#if events.length}
          <Points data={events} x="date" y="forecast" r={2.5} class="fill-accent stroke-none" />
        {/if}
        {#if today}
          <AnnotationLine
            x={today}
            label={m.today_word()}
            labelPlacement="top-left"
            labelXOffset={6}
            props={{
              line: { class: 'stroke-muted-foreground/60 [stroke-dasharray:4_4]' },
              label: { class: 'fill-muted-foreground text-[13px]' },
            }}
          />
        {/if}
        <Highlight lines points={{ class: 'fill-primary stroke-card stroke-2' }} />
      </Svg>
      <Tooltip.Root variant="none">
        {#snippet children({ data: row })}
          <div class="rounded-lg border bg-popover px-3 py-2 text-[13px] text-foreground shadow-lg">
            <p class="font-medium">{day(row.date.toISOString(), l)}</p>
            {#if row.actual !== null}
              <p class="num mt-0.5">{m.fc_actual()}: {number(row.actual, l)}</p>
              {#if row.fitted !== null}<p class="num text-muted-foreground">
                  {m.fc_fitted()}: {number(row.fitted, l, 1)}
                </p>{/if}
            {:else}
              <p class="num mt-0.5">{m.fc_forecast()}: {number(row.forecast, l, 1)}</p>
              <p class="num text-muted-foreground">
                80%: {number(row.lo80, l, 1)} – {number(row.hi80, l, 1)}
              </p>
              <p class="num text-muted-foreground">
                95%: {number(row.lo95, l, 1)} – {number(row.hi95, l, 1)}
              </p>
              {#if row.event}<p class="mt-0.5 text-accent-foreground dark:text-accent">{m.fc_event()}</p>{/if}
            {/if}
          </div>
        {/snippet}
      </Tooltip.Root>
    </Chart>
  </div>
</figure>
