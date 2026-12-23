<script lang="ts">
  import { page } from '$app/state'
  import Languages from '@lucide/svelte/icons/languages'
  import { locale, switchHref } from '$lib/i18n'

  /** The only Arabic on an English page is this label. It reloads the page: the language lives in the URL. */
  const other = $derived(
    locale() === 'ar' ? { label: 'English', lang: 'en' } : { label: 'العربية', lang: 'ar' },
  )
</script>

<a
  href={switchHref(page.url)}
  hreflang={other.lang}
  lang={other.lang}
  data-sveltekit-reload
  data-lang-switch
  class="inline-flex h-10 items-center max-md:h-11 gap-2 rounded-full border bg-card px-3 text-sm font-medium text-foreground/80 hover:bg-muted"
>
  <Languages class="size-4" aria-hidden="true" />
  <span>{other.label}</span>
</a>
