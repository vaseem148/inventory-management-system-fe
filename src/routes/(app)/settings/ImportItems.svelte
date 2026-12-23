<script lang="ts">
  import Download from '@lucide/svelte/icons/download'
  import FileCheck from '@lucide/svelte/icons/file-check'
  import Upload from '@lucide/svelte/icons/upload'
  import Badge from '$lib/components/ui/Badge.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Card from '$lib/components/ui/Card.svelte'
  import { act } from '$lib/act'
  import { authedFetch, type Schemas } from '$lib/api/client'
  import { download } from '$lib/download'
  import { number } from '$lib/format'
  import { locale } from '$lib/i18n'
  import { m } from '$lib/paraglide/messages'
  import { ApiError, problemFrom } from '$lib/problem'

  /** Items in and out as CSV: export, check a file without changing anything, then apply it. */
  const l = locale()
  let file = $state<File | null>(null)
  let text = $state('')
  let result = $state<Schemas['ImportResult'] | null>(null)
  let busy = $state(false)

  async function send(dryRun: boolean, key: string): Promise<Schemas['ImportResult']> {
    const response = await authedFetch(
      new Request(`/api/items/import${dryRun ? '?dryRun=true' : ''}`, {
        method: 'POST',
        headers: { 'content-type': 'text/csv', 'idempotency-key': key },
        body: text,
      }),
    )
    if (!response.ok) throw new ApiError(await problemFrom(response))
    return (await response.json()) as Schemas['ImportResult']
  }

  async function chosen(event: Event & { currentTarget: HTMLInputElement }) {
    const input = event.currentTarget
    const picked = input.files?.[0] ?? null
    // Emptied, so choosing the same file again after correcting it is a change too.
    input.value = ''
    if (!picked) return
    file = picked
    result = null
    text = ''
    text = await picked.text()
  }

  async function check() {
    busy = true
    result = await act((key) => send(true, key), { refresh: false })
    busy = false
  }

  async function apply() {
    busy = true
    const done = await act((key) => send(false, key), {
      success: (r) => m.import_done({ created: r.created, updated: r.updated }),
    })
    busy = false
    if (done) {
      result = done
      text = ''
      file = null
    }
  }
</script>

<Card title={m.import_title()} description={m.import_hint()}>
  {#snippet actions()}
    <Button
      size="sm"
      variant="secondary"
      onclick={() => act(() => download('/api/items/export.csv', 'makhzan-items.csv'), { refresh: false })}
    >
      <Download />{m.export_csv()}
    </Button>
  {/snippet}
  <div class="grid gap-4" data-import>
    <label
      class="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center text-sm transition-colors hover:border-primary/50 hover:bg-primary-soft/30"
    >
      <Upload class="size-6 text-primary" />
      <span class="font-medium">{file ? file.name : m.import_choose()}</span>
      <span class="text-[13px] text-muted-foreground">{m.import_columns()}</span>
      <input class="sr-only" type="file" accept=".csv,text/csv" onchange={chosen} data-import-file />
    </label>
    <div class="flex flex-wrap justify-end gap-2">
      <Button variant="secondary" disabled={!text || busy} onclick={check} data-import-check>
        <FileCheck />{m.import_check()}
      </Button>
      <Button
        disabled={!text || busy || !result?.dryRun || result.errors.length > 0}
        onclick={apply}
        data-import-apply
      >
        {m.import_apply()}
      </Button>
    </div>
    {#if result}
      <div class="rounded-lg border p-4 text-sm" role="status" data-import-result>
        <p class="font-medium">
          {result.dryRun ? m.import_preview() : m.import_applied()}:
          {m.import_counts({
            rows: number(result.rows, l),
            created: number(result.created, l),
            updated: number(result.updated, l),
            unchanged: number(result.unchanged, l),
          })}
        </p>
        {#if result.newCategories.length}
          <p class="mt-2 text-muted-foreground">
            {m.import_new_categories()}: {#each result.newCategories as c (c)}<Badge class="me-1">
                {c}
              </Badge>{/each}
          </p>
        {/if}
        {#if result.ignoredColumns.length}
          <p class="mt-2 text-accent-foreground dark:text-warning">
            {m.import_ignored()}: {#each result.ignoredColumns as c (c)}<Badge class="me-1" tone="warning">
                {c}
              </Badge>{/each}
          </p>
        {/if}
        {#if result.errors.length}
          <p class="mt-3 font-medium text-danger">{m.import_errors({ count: result.errors.length })}</p>
          <table class="table mt-2">
            <thead><tr><th>{m.line()}</th><th>{m.column()}</th><th>SKU</th><th>{m.problem()}</th></tr></thead>
            <tbody>
              {#each result.errors.slice(0, 50) as e, i (`${e.line}-${i}`)}
                <tr>
                  <td class="num">{e.line}</td>
                  <td class="num">{e.column ?? '—'}</td>
                  <td class="num">{e.sku ?? '—'}</td>
                  <td dir="auto">{e.message}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        {/if}
      </div>
    {/if}
  </div>
</Card>
