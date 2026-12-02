import { ApiError, NetworkError } from '../errors'
import { errorMessageKey } from '../messages'
import { shouldRetry } from '../query-client'

const api = (status: number, code = 'x') => new ApiError(status, { type: `https://errors.example/${code}`, status })

describe('query retry', () => {
  it('retries network errors and 5xx at most twice', () => {
    expect(shouldRetry(0, new NetworkError('offline'))).toBe(true)
    expect(shouldRetry(1, api(503))).toBe(true)
    expect(shouldRetry(2, api(503))).toBe(false)
  })

  it.each([400, 401, 403, 404, 409, 422, 429])('never retries %i', status => {
    expect(shouldRetry(0, api(status))).toBe(false)
  })
})

describe('errorMessageKey', () => {
  it('maps problem+json codes and statuses to translated messages', () => {
    expect(errorMessageKey(api(403, 'permission-denied'))).toBe('errors:permission-denied')
    expect(errorMessageKey(api(409, 'version-conflict'))).toBe('errors:conflict')
    expect(errorMessageKey(api(500))).toBe('errors:server')
    expect(errorMessageKey(new NetworkError('offline'))).toBe('errors:network')
    expect(errorMessageKey(new Error('boom'))).toBe('errors:unknown')
  })
})
