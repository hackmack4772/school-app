// React bindings for the outbox: the signed-in person's view and the sync triggers (online, foreground, back-off).
import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { AppState } from 'react-native'
import NetInfo, { useNetInfo } from '@react-native-community/netinfo'
import { useAuth } from '@/shared/auth'
import { outbox } from './instance'
import { viewFor } from './outbox'

export function useOutbox() {
  const state = useSyncExternalStore(outbox.subscribe, outbox.getState)
  const { personId } = useAuth()
  return useMemo(() => viewFor(state, personId), [state, personId])
}

export function useIsPending(dedupeKey: string): boolean {
  return useOutbox().pending.some(i => i.dedupeKey === dedupeKey)
}

export function useIsOffline(): boolean {
  const net = useNetInfo()
  return net.isConnected === false || net.isInternetReachable === false
}

// Mount once; runs while a person is signed in
export function useOutboxSync(personId: string | null) {
  useEffect(() => {
    if (!personId) return
    void outbox.flush({ force: true })
    const offNet = NetInfo.addEventListener(s => {
      if (s.isConnected && s.isInternetReachable !== false) void outbox.flush({ force: true })
    })
    const appState = AppState.addEventListener('change', s => {
      if (s === 'active') void outbox.flush({ force: true })
    })

    // Wake up when the next item's back-off ends
    let timer: ReturnType<typeof setTimeout> | undefined
    const schedule = () => {
      clearTimeout(timer)
      const at = outbox.nextAttemptAt()
      if (at) timer = setTimeout(() => void outbox.flush(), Math.max(at - Date.now(), 0))
    }
    const offState = outbox.subscribe(schedule)
    schedule()

    return () => {
      offNet()
      appState.remove()
      offState()
      clearTimeout(timer)
    }
  }, [personId])
}
