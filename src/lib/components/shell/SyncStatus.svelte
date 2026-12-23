<script lang="ts">
  import CloudUpload from '@lucide/svelte/icons/cloud-upload'
  import CloudOff from '@lucide/svelte/icons/cloud-off'
  import Check from '@lucide/svelte/icons/check'
  import LoaderCircle from '@lucide/svelte/icons/loader-circle'
  import OctagonX from '@lucide/svelte/icons/octagon-x'
  import Button from '$lib/components/ui/Button.svelte'
  import Dialog from '$lib/components/ui/Dialog.svelte'
  import { locale } from '$lib/i18n'
  import { relative } from '$lib/format'
  import { problemText } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'
  import { status } from '$lib/status.svelte'
  import { sync } from '$lib/sync.svelte'
  import { cn } from '$lib/utils'

  /** compact: the dot and count only (top bar); otherwise a sentence (phone screens). */
  let { compact = false }: { compact?: boolean } = $props()
  let open = $state(false)

  const text = $derived.by(() => {
    switch (sync.summary) {
      case 'failed':
        return m.sync_failed({ count: sync.failed })
      case 'syncing':
        return m.sync_syncing({ count: sync.pending })
      case 'waiting':
        return status.online
          ? m.sync_waiting({ count: sync.pending })
          : m.sync_offline({ count: sync.pending })
      default:
        return status.online ? m.sync_saved() : m.sync_offline_none()
    }
  })
  const tone = $derived(
    sync.summary === 'failed'
      ? 'border-danger/30 bg-danger-soft text-danger'
      : sync.summary === 'saved' && status.online
        ? 'border-success/25 bg-success-soft text-success'
        : 'border-warning/40 bg-warning-soft text-accent-foreground dark:text-warning',
  )
</script>

<button
  type="button"
  data-sync={sync.summary}
  data-pending={sync.pending}
  onclick={() => (open = true)}
  class={cn(
    'inline-flex items-center gap-2 rounded-full border font-medium transition-colors',
    compact ? 'h-10 px-3 text-[13px] max-md:h-11' : 'min-h-11 w-full px-4 py-2 text-sm',
    tone,
  )}
  aria-label={compact ? text : undefined}
>
  {#if sync.summary === 'failed'}
    <OctagonX class="size-4 shrink-0" />
  {:else if sync.summary === 'syncing'}
    <LoaderCircle class="size-4 shrink-0 animate-spin" />
  {:else if !status.online}
    <CloudOff class="size-4 shrink-0" />
  {:else if sync.summary === 'waiting'}
    <CloudUpload class="size-4 shrink-0" />
  {:else}
    <Check class="size-4 shrink-0" />
  {/if}
  {#if compact}
    <span class="num">{sync.pending + sync.failed > 0 ? sync.pending + sync.failed : ''}</span>
    <span class="hidden xl:inline">
      {sync.summary === 'saved' ? m.sync_short_saved() : m.sync_short_waiting()}
    </span>
  {:else}
    <span class="text-start">{text}</span>
  {/if}
</button>

<Dialog bind:open title={m.sync_title()} description={text}>
  {#if sync.entries.length === 0}
    <p class="text-sm text-muted-foreground">{m.sync_nothing()}</p>
  {:else}
    <ul class="space-y-3" data-outbox>
      {#each sync.entries as entry (entry.key)}
        <li class="rounded-lg border p-3">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="text-sm font-medium">{entry.label}</p>
              <p class="mt-0.5 text-[13px] text-muted-foreground">
                {relative(new Date(entry.createdAt).toISOString(), locale())}
                · {entry.state === 'failed'
                  ? m.sync_entry_failed()
                  : m.sync_entry_waiting({ count: entry.attempts })}
              </p>
              {#if entry.error && entry.error !== 'offline'}
                <p class="mt-1 text-[13px] text-danger">
                  {problemText(entry.code, entry.error, locale()).title}
                </p>
              {/if}
            </div>
          </div>
          <div class="mt-3 flex gap-2">
            <Button size="sm" variant="secondary" onclick={() => sync.retry(entry.key)}>{m.retry()}</Button>
            {#if entry.state === 'failed' || (entry.attempts >= 3 && entry.error !== 'offline')}
              <Button size="sm" variant="ghost" class="text-danger" onclick={() => sync.discard(entry.key)}>
                {m.discard()}
              </Button>
            {/if}
          </div>
        </li>
      {/each}
    </ul>
  {/if}
  {#if sync.others > 0}
    <p class="mt-4 rounded-lg bg-muted px-3 py-2 text-[13px] text-muted-foreground" data-outbox-others>
      {m.sync_others({ count: sync.others })}
    </p>
  {/if}
  {#snippet footer()}
    <Button variant="secondary" onclick={() => sync.now()} disabled={!status.online || sync.pending === 0}>
      {m.sync_now()}
    </Button>
  {/snippet}
</Dialog>
