<script lang="ts">
  import PageHeader from '$lib/components/PageHeader.svelte'
  import Await from '$lib/components/ui/Await.svelte'
  import Card from '$lib/components/ui/Card.svelte'
  import Skeleton from '$lib/components/ui/Skeleton.svelte'
  import { money, number, percent } from '$lib/format'
  import { href, locale } from '$lib/i18n'
  import { abcAdvice } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'

  let { data } = $props()
  const l = locale()
  const rows = ['A', 'B', 'C']
  const columns = ['X', 'Y', 'Z']
</script>

<PageHeader title={m.nav_abc_xyz()} description={m.abc_hint()} />

<Await promise={data.report}>
  {#snippet loading()}<Skeleton class="h-[480px] rounded-xl" />{/snippet}
  {#snippet children(r)}
    {const total = $derived(r.cells.reduce((s, c) => s + c.consumptionFils, 0))}
    {const top = $derived(Math.max(1, ...r.cells.map((c) => c.consumptionFils)))}
    <div class="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <Card padded={false}>
        <div class="scroll-thin overflow-x-auto p-2 sm:p-5">
          <table
            class="w-full min-w-[520px] border-separate border-spacing-1.5 sm:min-w-[640px] sm:border-spacing-2"
            data-abc-matrix
          >
            <caption class="sr-only">{m.nav_abc_xyz()}</caption>
            <thead>
              <tr>
                <td></td>
                {#each columns as x (x)}
                  <th scope="col" class="pb-1 text-start text-sm font-semibold">
                    {x}
                    <span class="block text-[13px] font-normal text-muted-foreground">
                      {x === 'X' ? m.xyz_x() : x === 'Y' ? m.xyz_y() : m.xyz_z()}
                    </span>
                  </th>
                {/each}
              </tr>
            </thead>
            <tbody>
              {#each rows as a (a)}
                <tr>
                  <th scope="row" class="w-8 pe-2 text-start align-top text-sm font-semibold sm:w-28">
                    {a}
                    <span class="block text-[13px] font-normal text-muted-foreground max-sm:sr-only">
                      {a === 'A' ? m.abc_a() : a === 'B' ? m.abc_b() : m.abc_c()}
                    </span>
                  </th>
                  {#each columns as x (x)}
                    {const cell = $derived(r.cells.find((c) => c.abc === a && c.xyz === x))}
                    {const share = $derived((cell?.consumptionFils ?? 0) / top)}
                    {const step = $derived(
                      share > 0.6 ? 5 : share > 0.3 ? 4 : share > 0.1 ? 2 : share > 0 ? 1 : 0,
                    )}
                    {const dark = $derived(step >= 4)}
                    <td class="align-top">
                      <a
                        href={href(`/items?abc=${a}&xyz=${x}`)}
                        class="block h-full min-h-32 rounded-xl border p-3 transition-colors hover:border-primary/50"
                        style:background="var(--heat-{step})"
                        title={m.abc_open({ abc: `${a}${x}` })}
                        data-cell="{a}{x}"
                      >
                        <span class="flex items-baseline justify-between gap-2">
                          <span class="text-lg font-semibold {dark ? 'text-primary-foreground' : ''}">
                            {a}{x}
                          </span>
                          <span class="num text-sm {dark ? 'text-primary-foreground' : 'text-foreground/80'}">
                            {m.items_n({ count: cell?.items ?? 0, n: number(cell?.items ?? 0, l) })}
                          </span>
                        </span>
                        <span
                          class="num mt-1 block text-sm font-medium {dark ? 'text-primary-foreground' : ''}"
                        >
                          {money(cell?.consumptionFils ?? 0, l, { compact: true })} · {percent(
                            (cell?.consumptionFils ?? 0) / Math.max(1, total),
                            l,
                            0,
                          )}
                        </span>
                        <span
                          class="num block text-[13px] {dark
                            ? 'text-primary-foreground'
                            : 'text-foreground/80'}"
                        >
                          {m.abc_stock({ value: money(cell?.valueFils ?? 0, l, { compact: true }) })}
                        </span>
                        <span
                          class="mt-2 block text-[13px] leading-snug {dark
                            ? 'text-primary-foreground'
                            : 'text-foreground/80'}"
                        >
                          {abcAdvice(`${a}${x}`)}
                        </span>
                      </a>
                    </td>
                  {/each}
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title={m.abc_how()}>
        <div class="grid gap-3 text-sm text-muted-foreground">
          <p>{m.abc_how_abc()}</p>
          <p>{m.abc_how_xyz()}</p>
          <p>{m.abc_how_amount()}</p>
          <p>{m.abc_how_use()}</p>
        </div>
      </Card>
    </div>
  {/snippet}
</Await>
