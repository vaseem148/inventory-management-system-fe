import { api, data } from '$lib/api/client'
import { session } from '$lib/session.svelte'
import type { PageLoad } from './$types'

export const load: PageLoad = async ({ depends, parent }) => {
  depends('app:data')
  await parent()
  const admin = session.can('admin')
  return {
    demo: data(api.GET('/api/health')).then(
      (health) => health.demo,
      () => false,
    ),
    users: admin ? data(api.GET('/api/users')) : Promise.resolve([]),
    settings: admin ? await data(api.GET('/api/settings')) : null,
  }
}
