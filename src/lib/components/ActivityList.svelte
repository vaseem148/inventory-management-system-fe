<script lang="ts">
  import { flip } from 'svelte/animate'
  import { fade } from 'svelte/transition'
  import { when, relative } from '$lib/format'
  import { href, locale } from '$lib/i18n'
  import { actionLabel, entityPath, summaryText } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'
  import { cn } from '$lib/utils'

  interface Row {
    id: number
    at: string
    action: string
    summary: string
    entity?: string
    entityId?: number | null
    user?: string | null
    userName?: string | null
  }

  /**
   * What happened, newest first. The API writes its summaries in English; the Arabic page names the action in
   * Arabic instead and keeps the English sentence as the tooltip.
   */
  let { rows, compact = false }: { rows: Row[]; compact?: boolean } = $props()
  const l = locale()

  const tone = (action: string) =>
    action.startsWith('alert') || action.endsWith('quarantine') || action.endsWith('blocked')
      ? 'bg-danger'
      : action.startsWith('po') || action.startsWith('transfer.received')
        ? 'bg-primary'
        : action.startsWith('order')
          ? 'bg-accent'
          : action.startsWith('count')
            ? 'bg-info'
            : 'bg-muted-foreground'
</script>

<ol class="relative space-y-0.5" data-activity>
  {#each rows as row (row.id)}
    {const to = $derived(row.entity ? entityPath(row.entity, row.entityId) : null)}
    {const who = $derived(row.user ?? row.userName)}
    <li
      class={cn('relative flex gap-3 rounded-lg px-2 py-2.5', to && 'transition-colors hover:bg-muted/60')}
      animate:flip={{ duration: 220 }}
      in:fade={{ duration: 200 }}
      data-action={row.action}
    >
      <span class="mt-1.5 size-2 shrink-0 rounded-full {tone(row.action)}" aria-hidden="true"></span>
      <div class="min-w-0 flex-1">
        <p class="text-sm leading-snug" title={l === 'ar' ? row.summary : undefined}>
          {#if to}
            <!-- The whole row leads there: a line of text is too thin for a thumb. -->
            <a href={href(to)} class="after:absolute after:inset-0 after:content-[''] hover:text-primary">
              {l === 'ar' ? actionLabel(row.action) : summaryText(row.summary)}
            </a>
          {:else}
            {l === 'ar' ? actionLabel(row.action) : summaryText(row.summary)}
          {/if}
        </p>
        <p class="mt-0.5 text-[13px] text-muted-foreground">
          <time class="relative" datetime={row.at} title={when(row.at, l)}>{relative(row.at, l)}</time>
          {#if who && (!compact || l === 'ar')}· {who}{:else if !who && !compact}· {m.the_system()}{/if}
        </p>
      </div>
    </li>
  {/each}
</ol>
