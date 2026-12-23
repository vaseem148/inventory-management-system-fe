<script lang="ts">
  import RefreshCw from '@lucide/svelte/icons/refresh-cw'
  import PageHeader from '$lib/components/PageHeader.svelte'
  import Stat from '$lib/components/Stat.svelte'
  import Await from '$lib/components/ui/Await.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Card from '$lib/components/ui/Card.svelte'
  import Skeleton from '$lib/components/ui/Skeleton.svelte'
  import { act } from '$lib/act'
  import { api, data as get } from '$lib/api/client'
  import { day, number, percent, when } from '$lib/format'
  import { locale } from '$lib/i18n'
  import { demandClass, modelLabel } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'
  import { session } from '$lib/session.svelte'

  let { data } = $props()
  const l = locale()
  let busy = $state(false)

  async function run() {
    busy = true
    await act(() => get(api.POST('/api/forecast/run')), { success: m.forecast_queued(), refresh: false })
    busy = false
  }

  const share = (part: number, whole: number) => (whole ? part / whole : 0)
</script>

<PageHeader title={m.nav_forecast()} description={m.forecast_hint()}>
  {#snippet actions()}
    {#if session.can('admin', 'manager')}
      <Button variant="secondary" disabled={busy} onclick={run} data-run-forecast>
        <RefreshCw />{m.forecast_run()}
      </Button>
    {/if}
  {/snippet}
</PageHeader>

<Await promise={data.accuracy}>
  {#snippet loading()}
    <div class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {#each Array(4) as _, i (i)}<Skeleton class="h-24 rounded-xl" />{/each}
    </div>
    <Skeleton class="mt-4 h-80 rounded-xl" />
  {/snippet}
  {#snippet children(a)}
    {const s = $derived(a.summary)}
    {const models = $derived(Object.entries(s.models as Record<string, number>).sort((x, y) => y[1] - x[1]))}
    {const classes = $derived(
      Object.entries(s.classes as Record<string, number>).sort((x, y) => y[1] - x[1]),
    )}
    <div class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4" data-accuracy>
      <Stat label="WAPE" value={percent(s.wape, l)} hint={m.wape_hint()} />
      <Stat label={m.median_mase()} value={number(s.medianMase, l, 2)} hint={m.mase_hint()} />
      <Stat
        label={m.beat_naive()}
        value={percent(s.beatNaive, l, 0)}
        hint={m.beat_naive_hint({ tested: number(s.tested, l) })}
        tone={s.beatNaive >= 0.5 ? 'good' : 'warn'}
      />
      <Stat
        label={m.series()}
        value={number(s.series, l)}
        hint={a.latest?.finishedAt ? m.last_run({ when: when(a.latest.finishedAt, l) }) : undefined}
      />
    </div>

    <div class="mt-4 grid gap-4 xl:grid-cols-3">
      <Card class="xl:col-span-2" title={m.by_model()} description={m.by_model_hint()} padded={false}>
        <div class="scroll-thin overflow-x-auto">
          <table class="table">
            <thead>
              <tr>
                <th>{m.fc_model()}</th>
                <th>{m.demand_class()}</th>
                <th class="text-end">{m.series()}</th>
                <th class="text-end">{m.mean_wape()}</th>
                <th class="text-end">{m.median_wape()}</th>
                <th class="text-end">{m.mean_mase()}</th>
              </tr>
            </thead>
            <tbody>
              {#each a.byModel as row (`${row.model}-${row.demandClass}`)}
                <tr>
                  <td class="font-medium">{modelLabel(row.model)}</td>
                  <td class="text-muted-foreground">{demandClass(row.demandClass)}</td>
                  <td class="num text-end">{number(row.series, l)}</td>
                  <td class="num text-end">{percent(row.meanWape, l)}</td>
                  <td class="num text-end">{percent(row.medianWape, l)}</td>
                  <td class="num text-end">
                    <span class={row.meanMase > 1 ? 'text-danger' : ''}>{number(row.meanMase, l, 2)}</span>
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </Card>
      <div class="grid content-start gap-4">
        <Card title={m.models_chosen()}>
          <ul class="grid gap-2 text-sm">
            {#each models as [model, count] (model)}
              <li>
                <div class="flex justify-between gap-3">
                  <span>{modelLabel(model)}</span><span class="num text-muted-foreground">
                    {number(count, l)}
                  </span>
                </div>
                <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    class="h-full rounded-full bg-primary"
                    style:width="{share(count, s.series) * 100}%"
                  ></div>
                </div>
              </li>
            {/each}
          </ul>
        </Card>
        <Card title={m.demand_classes()}>
          <ul class="grid gap-2 text-sm">
            {#each classes as [cls, count] (cls)}
              <li class="flex justify-between gap-3">
                <span>{demandClass(cls)}</span><span class="num text-muted-foreground">
                  {number(count, l)}
                </span>
              </li>
            {/each}
          </ul>
          <p class="mt-4 text-[13px] text-muted-foreground">
            {m.dash_forecast_note({ uplifts: s.uplifts, n: number(s.uplifts, l), to: day(s.historyTo, l) })}
          </p>
        </Card>
      </div>
    </div>
  {/snippet}
</Await>
