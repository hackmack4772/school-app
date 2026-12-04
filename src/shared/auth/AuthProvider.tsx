import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { env } from '@/config/env'
import { configureApiAuth } from '@/shared/api'
import {
  currentPersonId,
  subjectOf,
  endSession,
  getAccessToken,
  refreshTokens,
  restoreSession,
  startSession,
  toTokens,
} from './session'


type Status = 'loading' | 'signedOut' | 'signedIn'
type AuthValue = {
  status: Status
  personId: string | null // token `sub`, owner of queued writes
  expired: boolean // last session ended because it expired, not by the user
  ready: boolean // discovery loaded, the sign-in button can be pressed
  signIn: (email: string, password: string) => Promise<boolean>
  signOut: (opts: { discard: boolean }) => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)
export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading')
  const [personId, setPersonId] = useState<string | null>(null)
  const [expired, setExpired] = useState(false)
  const queryClient = useQueryClient()
  const end = useCallback(
    async (userInitiated: boolean, discard: boolean) => {
      await endSession({ userInitiated, discard })
      queryClient.clear()
      setPersonId(null)
      setExpired(!userInitiated)
      setStatus('signedOut')
    },
    [queryClient],
  )
  const signOut = useCallback(({ discard }: { discard: boolean }) => end(true, discard), [end])

  useEffect(() => {
    configureApiAuth({ getAccessToken, refresh: refreshTokens, onUnauthorized: () => void end(false, false) })
    void restoreSession().then(ok => {
      setPersonId(currentPersonId())
      setStatus(ok ? 'signedIn' : 'signedOut')
    })
  }, [end])

  const signIn = useCallback(async (email: string, password: string) => {
    const response = await fetch(env.oidcIssuer + '/protocol/openid-connect/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'password', client_id: env.oidcClientId,
        username: email.trim().toLowerCase(), password, scope: 'openid profile email',
      }).toString(),
    })
    if (!response.ok) return false
    const token = await response.json()
    if (!subjectOf(token.access_token) || !token.refresh_token || !(token.expires_in > 0)) return false
    await startSession(toTokens({ accessToken: token.access_token, refreshToken: token.refresh_token,
      idToken: token.id_token, expiresIn: token.expires_in }))
    setPersonId(currentPersonId())
    setExpired(false)
    setStatus('signedIn')
    return true
  }, [])

  const value = useMemo(
    () => ({ status, personId, expired, ready: status !== 'loading', signIn, signOut }),
    [status, personId, expired, signIn, signOut],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const v = useContext(AuthContext)
  if (!v) throw new Error('useAuth must be used inside AuthProvider')
  return v
}
