<script lang="ts">
  import { goto } from '$app/navigation'
  import { page } from '$app/state'
  import { catalog } from '$lib/catalog.svelte'
  import { signInHref } from '$lib/guard'
  import { href } from '$lib/i18n'
  import { live } from '$lib/live.svelte'
  import { session } from '$lib/session.svelte'

  /**
   * When the session ends while a page is open, this leads to the sign-in page: after signing out (here or in
   * another tab) to a plain one, after the API dropped the session to one that comes back here.
   */
  $effect(() => {
    if (!session.ended) return
    live.stop()
    catalog.clear()
    void goto(session.ended === 'lost' ? signInHref(page.url) : href('/sign-in'))
  })
</script>
