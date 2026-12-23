/**
 * Saves a file the API makes (the items CSV) with the person's token, which a plain link could not carry.
 */
import { authedFetch } from '$lib/api/client'
import { ApiError, problemFrom } from '$lib/problem'

export async function download(path: string, filename: string): Promise<void> {
  const response = await authedFetch(new Request(path))
  if (!response.ok) throw new ApiError(await problemFrom(response))
  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
