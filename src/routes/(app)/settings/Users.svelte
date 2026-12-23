<script lang="ts">
  import UserPlus from '@lucide/svelte/icons/user-plus'
  import Await from '$lib/components/ui/Await.svelte'
  import Badge from '$lib/components/ui/Badge.svelte'
  import Button from '$lib/components/ui/Button.svelte'
  import Card from '$lib/components/ui/Card.svelte'
  import Dialog from '$lib/components/ui/Dialog.svelte'
  import Skeleton from '$lib/components/ui/Skeleton.svelte'
  import { act } from '$lib/act'
  import { api, data, type Schemas } from '$lib/api/client'
  import { relative } from '$lib/format'
  import { locale } from '$lib/i18n'
  import { roleCan, roleLabel } from '$lib/labels'
  import { m } from '$lib/paraglide/messages'
  import { session } from '$lib/session.svelte'

  type Role = Schemas['UserInput']['role']
  const roles: Role[] = ['admin', 'manager', 'staff', 'viewer']

  let { users, demo }: { users: Promise<Schemas['ListUsersRow'][]>; demo: Promise<boolean> } = $props()
  const l = locale()

  /** While the demo is on, nobody can change the accounts that every visitor shares. */
  let locked = $state(false)
  $effect(() => {
    void demo.then((on) => (locked = on))
  })

  let adding = $state(false)
  let name = $state('')
  let email = $state('')
  let role = $state<Role>('staff')
  let password = $state('')
  let busy = $state(false)

  async function change(id: number, body: Schemas['UserChange'], success: string) {
    busy = true
    const done = await act(
      (key) =>
        data(
          api.PUT('/api/users/{id}', { params: { path: { id }, header: { 'Idempotency-Key': key } }, body }),
        ),
      { success },
    )
    busy = false
    return done !== null
  }

  async function add(event: SubmitEvent) {
    event.preventDefault()
    busy = true
    const made = await act(
      (key) =>
        data(
          api.POST('/api/users', {
            params: { header: { 'Idempotency-Key': key } },
            body: { name: name.trim(), email: email.trim(), role, password },
          }),
        ),
      { success: (u) => m.user_added({ name: u.name }) },
    )
    busy = false
    if (made) {
      adding = false
      name = email = password = ''
      role = 'staff'
    }
  }
</script>

<Card title={m.users()} description={m.users_hint()} padded={false}>
  {#snippet actions()}
    <Button size="sm" onclick={() => (adding = true)} data-add-user><UserPlus />{m.user_add()}</Button>
  {/snippet}
  <Await promise={users}>
    {#snippet loading()}<div class="space-y-2 p-4">
        {#each Array(8) as _, i (i)}<Skeleton class="h-12" />{/each}
      </div>{/snippet}
    {#snippet children(rows)}
      {#if locked && rows.some((u) => u.demo)}
        <p class="border-b bg-muted/50 px-5 py-2.5 text-[13px] text-muted-foreground" data-demo-locked>
          {m.demo_locked()}
        </p>
      {/if}
      <div class="scroll-thin overflow-x-auto">
        <table class="table" data-users>
          <thead>
            <tr>
              <th>{m.user()}</th>
              <th>{m.role()}</th>
              <th class="max-md:hidden">{m.last_seen()}</th>
              <th>{m.col_status()}</th>
            </tr>
          </thead>
          <tbody>
            {#each rows as u (u.id)}
              <tr>
                <td class="whitespace-nowrap">
                  <span class="font-medium">{u.name}</span>
                  {#if u.demo}<Badge class="ms-1.5" tone="info">{m.demo()}</Badge>{/if}
                  <span class="num block text-[13px] text-muted-foreground">{u.email}</span>
                </td>
                <td>
                  <label>
                    <span class="sr-only">{m.role_of({ name: u.name })}</span>
                    <select
                      class="input w-48 md:h-9 md:w-44"
                      value={u.role}
                      disabled={busy || u.email === session.user?.email || (locked && u.demo)}
                      onchange={async (e) => {
                        const field = e.currentTarget
                        const role = field.value as Role
                        // Refused: show the role the person still has.
                        if (!(await change(u.id, { role }, m.user_changed({ name: u.name }))))
                          field.value = u.role
                      }}
                      title={roleCan(u.role)}
                    >
                      {#each roles as r (r)}<option value={r}>{roleLabel(r)}</option>{/each}
                    </select>
                  </label>
                </td>
                <td class="text-muted-foreground max-md:hidden">
                  {u.lastSeenAt ? relative(u.lastSeenAt, l) : m.never()}
                </td>
                <td>
                  <label
                    class="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm max-md:min-h-11"
                  >
                    <input
                      type="checkbox"
                      class="size-4 accent-[var(--color-primary)]"
                      checked={u.active}
                      disabled={busy || u.email === session.user?.email || (locked && u.demo)}
                      onchange={async (e) => {
                        const field = e.currentTarget
                        const active = field.checked
                        if (!(await change(u.id, { active }, m.user_changed({ name: u.name }))))
                          field.checked = u.active
                      }}
                    />
                    {u.active ? m.active() : m.inactive()}
                  </label>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/snippet}
  </Await>
</Card>

<Dialog bind:open={adding} title={m.user_add()} description={m.user_add_hint()}>
  <form id="add-user" class="grid gap-4" onsubmit={add}>
    <label class="field">
      <span>{m.name()}</span><input
        class="input"
        bind:value={name}
        required
        maxlength="120"
        autocomplete="off"
      />
    </label>
    <label class="field">
      <span>{m.email()}</span><input
        class="input"
        type="email"
        bind:value={email}
        required
        autocomplete="off"
      />
    </label>
    <label class="field">
      <span>{m.role()}</span>
      <select class="input" bind:value={role}>
        {#each roles as r (r)}<option value={r}>{roleLabel(r)}</option>{/each}
      </select>
      <span class="text-[13px] font-normal text-muted-foreground">{roleCan(role)}</span>
    </label>
    <label class="field">
      <span>{m.password()}</span><input
        class="input"
        type="password"
        bind:value={password}
        required
        minlength="8"
        autocomplete="new-password"
      />
    </label>
  </form>
  {#snippet footer()}
    <Button variant="secondary" onclick={() => (adding = false)}>{m.cancel()}</Button>
    <Button type="submit" form="add-user" disabled={busy}>{m.user_add()}</Button>
  {/snippet}
</Dialog>
