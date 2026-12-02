// Sign-in with Keycloak (authorization code + PKCE), session restore on start, expiry and sign-out.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { exchangeCodeAsync, makeRedirectUri, useAuthRequest, useAutoDiscovery } from 'expo-auth-session'
import * as WebBrowser from 'expo-web-browser'
import Constants from 'expo-constants'
import { useQueryClient } from '@tanstack/react-query'
import { env } from '@/config/env'
import { configureApiAuth } from '@/shared/api'
import {
  currentPersonId,
  endSession,
  getAccessToken,
  refreshTokens,
  restoreSession,
  startSession,
  toTokens,
} from './session'

WebBrowser.maybeCompleteAuthSession() // closes the popup on web after the redirect

type Status = 'loading' | 'signedOut' | 'signedIn'
type AuthValue = {
  status: Status
  personId: string | null // token `sub`, owner of queued writes
  expired: boolean // last session ended because it expired, not by the user
  ready: boolean // discovery loaded, the sign-in button can be pressed
  signIn: () => Promise<boolean>
  signOut: (opts: { discard: boolean }) => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)
const scheme = Constants.expoConfig?.scheme
const redirectUri = makeRedirectUri({ scheme: Array.isArray(scheme) ? scheme[0] : (scheme ?? 'schoolapp') })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading')
  const [personId, setPersonId] = useState<string | null>(null)
  const [expired, setExpired] = useState(false)
  const queryClient = useQueryClient()
  const discovery = useAutoDiscovery(env.oidcIssuer)
  const [request, , promptAsync] = useAuthRequest(
    { clientId: env.oidcClientId, scopes: ['openid', 'profile', 'email'], redirectUri, usePKCE: true },
    discovery,
  )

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

  const signIn = useCallback(async () => {
    if (!request || !discovery) return false
    const result = await promptAsync()
    if (result.type !== 'success' || !result.params.code) return false
    const r = await exchangeCodeAsync(
      {
        clientId: env.oidcClientId,
        code: result.params.code,
        redirectUri,
        extraParams: { code_verifier: request.codeVerifier ?? '' },
      },
      discovery,
    )
    await startSession(toTokens(r))
    setPersonId(currentPersonId())
    setExpired(false)
    setStatus('signedIn')
    return true
  }, [request, discovery, promptAsync])

  const value = useMemo(
    () => ({ status, personId, expired, ready: !!request && !!discovery, signIn, signOut }),
    [status, personId, expired, request, discovery, signIn, signOut],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const v = useContext(AuthContext)
  if (!v) throw new Error('useAuth must be used inside AuthProvider')
  return v
}
