import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** The address of this page with some query values changed; empty values are removed. */
export function withQuery(
  url: URL,
  changes: Record<string, string | number | boolean | null | undefined>,
): string {
  const next = new URL(url)
  for (const [name, value] of Object.entries(changes)) {
    if (value === null || value === undefined || value === '' || value === false)
      next.searchParams.delete(name)
    else next.searchParams.set(name, String(value))
  }
  return next.pathname + next.search
}

/** A whole number from the address, or undefined. */
export function intParam(url: URL, name: string): number | undefined {
  const value = Number(url.searchParams.get(name))
  return Number.isInteger(value) && value > 0 ? value : undefined
}
