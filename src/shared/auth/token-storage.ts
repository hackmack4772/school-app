// Tokens live in the OS keychain/keystore via SecureStore; web (dev only) falls back to AsyncStorage.
import { Platform } from 'react-native'
import * as SecureStore from 'expo-secure-store'
import AsyncStorage from '@react-native-async-storage/async-storage'

export type Tokens = {
  accessToken: string
  refreshToken?: string
  idToken?: string
  expiresAt: number // epoch ms
}

// One entry per token: SecureStore values should stay under ~2 KB and Keycloak JWTs are large
const FIELDS = ['accessToken', 'refreshToken', 'idToken', 'expiresAt'] as const
const key = (field: string) => `auth.${field}`

const store = {
  get: (k: string) => (Platform.OS === 'web' ? AsyncStorage.getItem(k) : SecureStore.getItemAsync(k)),
  set: (k: string, v: string) => (Platform.OS === 'web' ? AsyncStorage.setItem(k, v) : SecureStore.setItemAsync(k, v)),
  del: (k: string) => (Platform.OS === 'web' ? AsyncStorage.removeItem(k) : SecureStore.deleteItemAsync(k)),
}

export async function loadTokens(): Promise<Tokens | null> {
  const [accessToken, refreshToken, idToken, expiresAt] = await Promise.all(FIELDS.map(f => store.get(key(f))))
  if (!accessToken || !expiresAt) return null
  return { accessToken, refreshToken: refreshToken ?? undefined, idToken: idToken ?? undefined, expiresAt: +expiresAt }
}

export async function saveTokens(tokens: Tokens): Promise<void> {
  await clearTokens()
  for (const f of FIELDS) {
    const v = tokens[f]
    if (v !== undefined) await store.set(key(f), String(v))
  }
}

export async function clearTokens(): Promise<void> {
  await Promise.all(FIELDS.map(f => store.del(key(f))))
}
