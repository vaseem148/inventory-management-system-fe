/** RFC 9457 problems as the API sends them: a title and status for programs, a detail for people, a code. */
export interface Problem {
  title?: string
  status: number
  detail?: string
  code?: string
  /** Seconds after which it is worth trying again (Retry-After), when the API says so. */
  retryAfter?: number
  errors?: { message?: string; location?: string; value?: unknown }[]
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly problem: Problem
  constructor(problem: Problem) {
    // A refused form says which field; "validation failed" alone helps nobody.
    const fields = (problem.errors ?? [])
      .filter((e) => e.message)
      .slice(0, 3)
      .map((e) => `${(e.location ?? '').replace(/^(body|query|path)\.?/, '')} ${e.message}`.trim())
    const text = problem.detail || problem.title || `Request failed (${problem.status})`
    super(fields.length ? `${text}: ${fields.join('; ')}` : text)
    this.name = 'ApiError'
    this.status = problem.status
    this.code = problem.code ?? ''
    this.problem = problem
  }
}

/** Worth trying again later: timeouts, rate limits and server trouble. Anything else will fail the same way. */
export function isRetryable(status: number): boolean {
  return status === 408 || status === 429 || status >= 500
}

export async function problemFrom(response: Response): Promise<Problem> {
  const later = response.headers.has('retry-after') ? { retryAfter: retryAfter(response) } : {}
  try {
    const body = (await response.clone().json()) as Partial<Problem>
    return { ...body, ...later, status: body.status ?? response.status }
  } catch {
    return { ...later, status: response.status, title: response.statusText }
  }
}

/** Seconds the API asked to wait (Retry-After), within sensible bounds. */
export function retryAfter(response: Response, fallback = 5, most = 3600): number {
  const value = Number(response.headers.get('retry-after'))
  return Number.isFinite(value) && value > 0 ? Math.min(value, most) : fallback
}
