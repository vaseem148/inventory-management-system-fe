<script lang="ts">
  import { BarChart, Tooltip } from 'layerchart'

  /** One bar group per row; `label` is what the axis shows. */
  type Row = { label: string } & Record<string, string | number>
  interface Series {
    key: string
    label: string
    color: string
  }

  let {
    rows,
    series,
    title,
    format,
    tick = format,
    every = 1,
    caption,
  }: {
    rows: Row[]
    series: Series[]
    /** Names the chart for screen readers. */
    title: string
    format: (value: number) => string
    /** A shorter format for the axis. */
    tick?: (value: number) => string
    /** Show every nth label on the axis. */
    every?: number
    caption?: (row: Row) => string
  } = $props()
</script>

<div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground" aria-hidden="true">
  {#each series as s (s.key)}
    <span class="inline-flex items-center gap-1.5">
      <span class="size-2.5 rounded-sm" style:background={s.color}></span>{s.label}
    </span>
  {/each}
</div>
<figure class="relative mt-2 min-h-60 w-full flex-1" dir="ltr" aria-label={title}>
  <div class="absolute inset-0">
    <BarChart
      data={rows}
      x="label"
      {series}
      seriesLayout="group"
      bandPadding={0.25}
      groupPadding={0.08}
      padding={{ left: 64, bottom: 24, top: 8, right: 8 }}
      props={{
        xAxis: {
          ticks: (scale: { domain: () => string[] }) => scale.domain().filter((_, i) => i % every === 0),
        },
        yAxis: { format: (v: number) => tick(v), ticks: 4 },
        // Bars get a black outline unless told otherwise.
        bars: { radius: 4, strokeWidth: 0, stroke: 'none' },
      }}
    >
      {#snippet tooltip()}
        <Tooltip.Root variant="none">
          {#snippet children({ data: row })}
            <div class="rounded-lg border bg-popover px-3 py-2 text-[13px] text-foreground shadow-lg">
              <p class="font-medium">{caption ? caption(row) : row.label}</p>
              {#each series as s (s.key)}
                <p class="num mt-0.5">
                  <span style:color={s.color}>■</span>
                  {s.label}: {format(Number(row[s.key]))}
                </p>
              {/each}
            </div>
          {/snippet}
        </Tooltip.Root>
      {/snippet}
    </BarChart>
  </div>
</figure>
