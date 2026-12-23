<script lang="ts">
  import { page } from '$app/state'
  import StarMark from '$lib/components/StarMark.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import { href } from '$lib/i18n'
  import { m } from '$lib/paraglide/messages'

  const missing = $derived(page.status === 404)
</script>

<svelte:head>
  <title>{missing ? m.error_not_found() : m.error_load()} · {m.the_system()}</title>
</svelte:head>

<main id="main" class="stars flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
  <StarMark class="size-14" />
  <p class="num text-sm font-medium text-muted-foreground">{page.status}</p>
  <h1 class="text-2xl font-semibold tracking-tight">
    {missing ? m.error_not_found() : m.error_load()}
  </h1>
  <p class="max-w-md text-sm text-muted-foreground">
    {missing ? m.error_404_hint() : m.err_offline()}
  </p>
  <div class="flex flex-wrap justify-center gap-2">
    {#if !missing}<Button onclick={() => location.reload()}>{m.try_again()}</Button>{/if}
    <Button variant={missing ? 'primary' : 'secondary'} href={href('/')}>{m.error_home()}</Button>
  </div>
</main>
