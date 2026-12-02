// React Query defaults: retry only network errors and 5xx (max 2), sensible stale times, offline-aware.
import { onlineManager, QueryClient } from '@tanstack/react-query'
import NetInfo from '@react-native-community/netinfo'
import { ApiError } from './errors'

const MAX_RETRIES = 2

// Same predicate as the web app: 4xx answers are final, everything else may succeed on retry
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_RETRIES) return false
  return !(error instanceof ApiError) || error.status >= 500
}

// Queries pause while offline and resume when NetInfo reports the connection back
onlineManager.setEventListener(setOnline =>
  NetInfo.addEventListener(s => setOnline(!!s.isConnected && s.isInternetReachable !== false)),
)

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: shouldRetry, staleTime: 30_000, gcTime: 24 * 60 * 60_000, networkMode: 'offlineFirst' },
      mutations: { retry: false }, // writes that must survive go through the outbox instead
    },
  })
}
