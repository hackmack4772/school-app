// Holds the current tokens outside React so the API client and the outbox can read them.
import { fetchDiscoveryAsync, refreshAsync, revokeAsync, type DiscoveryDocument } from 'expo-auth-session'
import { env } from '@/config/env'
import { clearTokens, loadTokens, saveTokens, type Tokens } from './token-storage'

const EXPIRY_SKEW_MS = 30_000 // refresh a little before the access token expires

let tokens: Tokens | null = null
let discovery: DiscoveryDocument | null = null
let refreshing: Promise<boolean> | null = null

type SignOutHook = (personId: string, discard: boolean) => Promise<void> | void
const signOutHooks: SignOutHook[] = []

// Modules that keep per-person data on the phone (outbox, /me cache) register a cleanup here
export function onSignOut(fn: SignOutHook) {
  signOutHooks.push(fn)
}

// The person behind the session: the access token's `sub` claim
export function currentPersonId(): string | null {
  return tokens ? subjectOf(tokens.accessToken) : null
}

export function subjectOf(jwt: string): string | null {
  try {
    const payload = jwt.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/')
    return (JSON.parse(atob(payload)) as { sub?: string }).sub ?? null
  } catch {
    return null
  }
}

export async function getDiscovery(): Promise<DiscoveryDocument> {
  discovery ??= await fetchDiscoveryAsync(env.oidcIssuer)
  return discovery
}

export async function restoreSession(): Promise<boolean> {
  tokens = await loadTokens()
  return tokens !== null
}

export async function startSession(next: Tokens): Promise<void> {
  tokens = next
  await saveTokens(next)
}

// userInitiated=false (session expired) touches nothing per-person; discard=true deletes unsent work
export async function endSession({ userInitiated, discard }: { userInitiated: boolean; discard: boolean }) {
  const personId = currentPersonId()
  const refreshToken = tokens?.refreshToken
  tokens = null
  await clearTokens()
  if (userInitiated && personId) await Promise.all(signOutHooks.map(fn => fn(personId, discard)))
  // Best effort: tell Keycloak to drop the refresh token; signing out locally must never fail
  if (userInitiated && refreshToken) {
    try {
      await revokeAsync({ clientId: env.oidcClientId, token: refreshToken }, await getDiscovery())
    } catch {}
  }
}

export async function getAccessToken(): Promise<string | null> {
  if (!tokens) return null
  if (Date.now() > tokens.expiresAt - EXPIRY_SKEW_MS) await refreshTokens()
  return tokens?.accessToken ?? null
}

// One refresh at a time; parallel callers share the same promise
export function refreshTokens(): Promise<boolean> {
  refreshing ??= doRefresh().finally(() => (refreshing = null))
  return refreshing
}

async function doRefresh(): Promise<boolean> {
  if (!tokens?.refreshToken) return false
  try {
    const d = await getDiscovery()
    const r = await refreshAsync({ clientId: env.oidcClientId, refreshToken: tokens.refreshToken }, d)
    await startSession(toTokens(r, tokens.refreshToken))
    return true
  } catch {
    return false
  }
}

export function toTokens(
  r: { accessToken: string; refreshToken?: string; idToken?: string; expiresIn?: number },
  previousRefresh?: string,
): Tokens {
  return {
    accessToken: r.accessToken,
    refreshToken: r.refreshToken ?? previousRefresh,
    idToken: r.idToken,
    expiresAt: Date.now() + (r.expiresIn ?? 300) * 1000,
  }
}
