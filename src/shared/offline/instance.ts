// The app-wide outbox instance, wired to AsyncStorage, the API client and the session owner.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { randomUUID } from 'expo-crypto'
import { apiRequest } from '@/shared/api'
import { currentPersonId, onSignOut } from '@/shared/auth/session'
import { Outbox } from './outbox'

export const outbox = new Outbox({
  storage: AsyncStorage,
  newId: randomUUID,
  currentOwner: currentPersonId,
  send: item =>
    apiRequest(item.path, {
      method: item.method,
      body: item.body,
      headers: { 'Idempotency-Key': item.idempotencyKey },
    }),
})

// Explicit sign-out: delete this person's unsent work only when they chose to
onSignOut((personId, discard) => (discard ? outbox.clearOwner(personId) : undefined))
