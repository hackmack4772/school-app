// Generic outbox: writes are saved on the phone first and sent in order when the server can be reached.
// Every item belongs to the person who queued it and is only ever sent with that person's session.
import { ApiError, isRetryable } from '@/shared/api/errors'

export type OutboxRequest = {
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  path: string
  body?: unknown // keep minimal: ids and statuses, no names or free text (stored unencrypted)
}

export type OutboxItem = OutboxRequest & {
  id: string
  ownerId: string // token `sub` of the person who queued it
  dedupeKey: string // one queued item per logical record, e.g. attendance:<sectionId>:<date>
  idempotencyKey: string // created once when queued and reused on every retry
  label: string // shown to the user in lists
  createdAt: number
  attempts: number
  nextAttemptAt: number
}

export type FailedItem = OutboxItem & {
  status: number
  code: string
  message: string
  conflict: boolean // 409: someone changed the record first (baseVersion), the user must redo it
}

export type OutboxState = { pending: OutboxItem[]; needsAttention: FailedItem[] }

export type OutboxDeps = {
  storage: { getItem(k: string): Promise<string | null>; setItem(k: string, v: string): Promise<void> }
  send: (item: OutboxItem) => Promise<unknown>
  newId: () => string
  currentOwner: () => string | null // signed-in person, null when signed out
  now?: () => number
}

const STORAGE_KEY = 'outbox.v2'
const MAX_BACKOFF_MS = 5 * 60_000

// 1s, 2s, 4s ... capped at 5 minutes
export const backoffMs = (attempts: number) => Math.min(1000 * 2 ** Math.max(attempts - 1, 0), MAX_BACKOFF_MS)

export class Outbox {
  private state: OutboxState = { pending: [], needsAttention: [] }
  private loading: Promise<void> | null = null
  private flushing: Promise<void> | null = null
  private saving: Promise<void> = Promise.resolve()
  private listeners = new Set<() => void>()
  private now: () => number

  constructor(private deps: OutboxDeps) {
    this.now = deps.now ?? Date.now
  }

  getState = (): OutboxState => this.state

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => void this.listeners.delete(fn)
  }

  load(): Promise<void> {
    this.loading ??= this.deps.storage.getItem(STORAGE_KEY).then(raw => {
      if (raw) this.state = JSON.parse(raw) as OutboxState
      this.emit()
    })
    return this.loading
  }

  // Queue a write. Same dedupeKey + same body = no-op (double tap); changed body replaces the queued one.
  async enqueue(input: OutboxRequest & { dedupeKey: string; label: string }): Promise<OutboxItem> {
    await this.load()
    const ownerId = this.deps.currentOwner()
    if (!ownerId) throw new Error('Cannot queue a write while signed out')
    const existing = this.state.pending.find(i => i.dedupeKey === input.dedupeKey && i.ownerId === ownerId)
    if (existing && JSON.stringify(existing.body) === JSON.stringify(input.body)) return existing

    // A changed body needs a new id and key: the server rejects a key reused with a different body
    const item: OutboxItem = {
      ...input,
      id: this.deps.newId(),
      ownerId,
      idempotencyKey: this.deps.newId(),
      createdAt: this.now(),
      attempts: 0,
      nextAttemptAt: 0,
    }
    const pending = existing
      ? this.state.pending.map(i => (i.id === existing.id ? item : i))
      : [...this.state.pending, item]
    const needsAttention = this.state.needsAttention.filter(
      i => !(i.dedupeKey === input.dedupeKey && i.ownerId === ownerId),
    )
    this.set({ pending, needsAttention })
    return item
  }

  // Send the signed-in person's items oldest first; stop at the first one that must wait so order is kept.
  flush(opts: { force?: boolean } = {}): Promise<void> {
    this.flushing ??= this.run(!!opts.force).finally(() => (this.flushing = null))
    return this.flushing
  }

  private async run(force: boolean) {
    await this.load()
    for (;;) {
      const owner = this.deps.currentOwner()
      const item = owner ? this.state.pending.find(i => i.ownerId === owner) : undefined
      if (!item || (!force && item.nextAttemptAt > this.now())) return
      try {
        await this.deps.send(item)
        this.set({ ...this.state, pending: this.state.pending.filter(i => i.id !== item.id) })
      } catch (e) {
        if (isRetryable(e)) {
          const attempts = item.attempts + 1
          const retried = { ...item, attempts, nextAttemptAt: this.now() + backoffMs(attempts) }
          this.set({ ...this.state, pending: this.state.pending.map(i => (i.id === item.id ? retried : i)) })
          return
        }
        this.moveToNeedsAttention(item, e as ApiError)
      }
      force = false // forcing only skips the wait of the first item
    }
  }

  private moveToNeedsAttention(item: OutboxItem, e: ApiError) {
    if (!this.state.pending.some(i => i.id === item.id)) return // replaced by a newer version while sending
    const failed: FailedItem = {
      ...item,
      status: e.status,
      code: e.code,
      message: e.problem.title ?? e.message,
      conflict: e.status === 409,
    }
    this.set({
      pending: this.state.pending.filter(i => i.id !== item.id),
      needsAttention: [...this.state.needsAttention, failed],
    })
  }

  // Put a refused item back at the end of the queue with the same Idempotency-Key
  retry(id: string) {
    const failed = this.state.needsAttention.find(i => i.id === id)
    if (!failed) return
    const { status: _s, code: _c, message: _m, conflict: _x, ...item } = failed
    this.set({
      pending: [...this.state.pending, { ...item, attempts: 0, nextAttemptAt: 0 }],
      needsAttention: this.state.needsAttention.filter(i => i.id !== id),
    })
  }

  dismiss(id: string) {
    this.set({ ...this.state, needsAttention: this.state.needsAttention.filter(i => i.id !== id) })
  }

  // Earliest time the signed-in person's next item may be retried (for the back-off timer)
  nextAttemptAt(): number | null {
    const owner = this.deps.currentOwner()
    return this.state.pending.find(i => i.ownerId === owner)?.nextAttemptAt ?? null
  }

  // Remove one person's items (explicit sign-out with "delete")
  async clearOwner(ownerId: string): Promise<void> {
    await this.load()
    this.set({
      pending: this.state.pending.filter(i => i.ownerId !== ownerId),
      needsAttention: this.state.needsAttention.filter(i => i.ownerId !== ownerId),
    })
    await this.saving
  }

  // Wait until the last change is written (tests and sign-out)
  persisted(): Promise<void> {
    return this.saving
  }

  private set(next: OutboxState) {
    this.state = next
    const raw = JSON.stringify(next)
    this.saving = this.saving.then(() => this.deps.storage.setItem(STORAGE_KEY, raw)).catch(() => {})
    this.emit()
  }

  private emit() {
    this.listeners.forEach(fn => fn())
  }
}

// What one person sees: their own queue, their refused items, and how many belong to someone else
export function viewFor(state: OutboxState, ownerId: string | null) {
  return {
    pending: state.pending.filter(i => i.ownerId === ownerId),
    needsAttention: state.needsAttention.filter(i => i.ownerId === ownerId),
    otherOwners: state.pending.filter(i => i.ownerId !== ownerId).length,
  }
}
