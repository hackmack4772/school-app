// Errors the API client throws: ApiError for HTTP answers (problem+json), NetworkError when no answer came back.
export type Problem = {
  type?: string
  title?: string
  status?: number
  detail?: unknown
  instance?: string
  requestId?: string
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly problem: Problem,
  ) {
    super(problem.title ?? `HTTP ${status}`)
  }

  // Stable machine code, e.g. 'permission-denied' from https://errors.../permission-denied
  get code(): string {
    return this.problem.type?.split('/').pop() ?? 'unknown'
  }
}

export class NetworkError extends Error {}

// Worth retrying later: no answer, timeouts, rate limits, server errors and "still processing"
export function isRetryable(e: unknown): boolean {
  if (!(e instanceof ApiError)) return true
  if (e.status === 401 || e.status === 408 || e.status === 429 || e.status >= 500) return true
  return e.status === 409 && e.code === 'idempotency-in-progress'
}
