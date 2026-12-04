// Maps any error to a translated, user-friendly message key in the 'errors' namespace.
import { ApiError, NetworkError } from './errors'

const KNOWN = [
  'permission-denied',
  'not-found',
  'validation-failed',
  'unauthenticated',
  'rate-limited',
  'attendance-locked',
  'period-mode',
  'daily-mode',
  'period-not-started',
  'consent-not-allowed',
  'consent-not-given',
  'notice-outdated',
  'correction-pending',
  'nothing-to-correct',
  'student-withdrawn',
]

export function errorMessageKey(error: unknown): string {
  if (error instanceof NetworkError) return 'errors:network'
  if (!(error instanceof ApiError)) return 'errors:unknown'
  if (KNOWN.includes(error.code)) return `errors:${error.code}`
  if (error.status === 409) return 'errors:conflict'
  if (error.status >= 500) return 'errors:server'
  return 'errors:unknown'
}
