<script lang="ts">
  import { AlertDialog } from 'bits-ui'
  import Button from '$lib/components/ui/Button.svelte'
  import { asked, reply } from '$lib/ask.svelte'
  import { m } from '$lib/paraglide/messages'
</script>

<AlertDialog.Root
  open={asked.question !== null}
  onOpenChange={(open) => {
    if (!open) reply(false)
  }}
>
  <AlertDialog.Portal>
    <AlertDialog.Overlay class="fixed inset-0 z-50 bg-[oklch(0.2_0.03_210/0.42)] backdrop-blur-[2px]" />
    <AlertDialog.Content
      class="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl border bg-popover p-6 text-foreground shadow-2xl outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-[0.98]"
      data-ask
    >
      <AlertDialog.Title class="text-lg font-semibold tracking-tight">
        {asked.question?.title}
      </AlertDialog.Title>
      {#if asked.question?.text}
        <AlertDialog.Description class="mt-1.5 text-sm text-muted-foreground">
          {asked.question.text}
        </AlertDialog.Description>
      {/if}
      <div class="mt-6 flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onclick={() => reply(false)}>{m.confirm_keep()}</Button>
        <Button variant="danger" onclick={() => reply(true)} data-ask-yes>{asked.question?.action}</Button>
      </div>
    </AlertDialog.Content>
  </AlertDialog.Portal>
</AlertDialog.Root>
