// Registers for push once per sign-in.
import { useEffect } from 'react'
import { registerForPush } from './register'

export function usePushRegistration(enabled: boolean) {
  useEffect(() => {
    if (enabled) void registerForPush()
  }, [enabled])
}
