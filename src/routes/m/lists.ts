/**
 * What the phone screens ask the API for. The start screen asks for the same lists as the screens behind it, so
 * whoever saw it can open those without a connection.
 */
import { api, data } from '$lib/api/client'
import { kept } from '$lib/kept'
import { session } from '$lib/session.svelte'

function mine<T>(question: string, ask: () => Promise<T>) {
  const answer = kept(session.user?.id, question, ask)
  // A page takes these unawaited. If it never shows, nobody looks at them, and that is no error.
  answer.catch(() => {})
  return answer
}

export const picks = (warehouse: number) =>
  mine(`picks ${warehouse}`, () => data(api.GET('/api/picks', { params: { query: { warehouse } } })))

export const orders = (warehouse: number) =>
  mine(`orders ${warehouse}`, () =>
    data(
      api.GET('/api/purchase-orders', {
        params: { query: { warehouse, status: 'sent,partial', limit: 200 } },
      }),
    ),
  )

export const order = (id: number) =>
  mine(`order ${id}`, () => data(api.GET('/api/purchase-orders/{id}', { params: { path: { id } } })))

export const counts = (warehouse: number) =>
  mine(`counts ${warehouse}`, () =>
    data(api.GET('/api/counts', { params: { query: { warehouse, status: 'open', limit: 50 } } })),
  )

export const count = (id: number) =>
  mine(`count ${id}`, () => data(api.GET('/api/counts/{id}', { params: { path: { id } } })))
