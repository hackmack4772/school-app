import { ApiError, NetworkError } from '@/shared/api/errors'
import { Outbox, backoffMs, viewFor, type OutboxItem } from '../outbox'

// In-memory stand-in for AsyncStorage
function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial }
  return {
    data,
    getItem: async (k: string) => data[k] ?? null,
    setItem: async (k: string, v: string) => void (data[k] = v),
  }
}

function setup(send: (item: OutboxItem) => Promise<unknown>, storage = memoryStorage()) {
  let n = 0
  let clock = 1_000
  let owner: string | null = 'teacher-a'
  const outbox = new Outbox({ storage, send, newId: () => `id-${++n}`, now: () => clock, currentOwner: () => owner })
  return {
    outbox,
    storage,
    advance: (ms: number) => (clock += ms),
    signInAs: (who: string | null) => (owner = who),
  }
}

const req = (dedupeKey: string, body: unknown = { a: 1 }) => ({
  method: 'POST' as const,
  path: `/things/${dedupeKey}`,
  body,
  dedupeKey,
  label: dedupeKey,
})

const offline = () => Promise.reject(new NetworkError('offline'))
const problem = (status: number, code = 'validation-failed') =>
  new ApiError(status, { type: `https://errors.example/${code}`, title: `failed ${status}`, status })

describe('Outbox', () => {
  it('persists queued items and loads them in a new instance', async () => {
    const { outbox, storage } = setup(offline)
    await outbox.enqueue(req('a'))
    await outbox.persisted()

    const again = setup(offline, storage).outbox
    await again.load()
    expect(again.getState().pending.map(i => i.dedupeKey)).toEqual(['a'])
  })

  it('flushes in the order items were queued', async () => {
    const sent: string[] = []
    const { outbox } = setup(async item => void sent.push(item.dedupeKey))
    await outbox.enqueue(req('a'))
    await outbox.enqueue(req('b'))
    await outbox.enqueue(req('c'))
    await outbox.flush()
    expect(sent).toEqual(['a', 'b', 'c'])
    expect(outbox.getState().pending).toEqual([])
  })

  it('reuses the same Idempotency-Key on every retry and backs off', async () => {
    const keys: string[] = []
    let online = false
    const { outbox, advance } = setup(async item => {
      keys.push(item.idempotencyKey)
      if (!online) throw new NetworkError('offline')
    })
    await outbox.enqueue(req('a'))
    await outbox.flush()
    expect(outbox.getState().pending[0]!.attempts).toBe(1)

    await outbox.flush() // still inside the back-off window: nothing is sent
    expect(keys).toHaveLength(1)

    advance(backoffMs(1))
    online = true
    await outbox.flush()
    expect(keys).toHaveLength(2)
    expect(new Set(keys).size).toBe(1)
    expect(outbox.getState().pending).toEqual([])
  })

  it('stops at the first retryable failure so later items wait their turn', async () => {
    const sent: string[] = []
    const { outbox } = setup(async item => {
      sent.push(item.dedupeKey)
      if (item.dedupeKey === 'a') throw problem(503, 'unavailable')
    })
    await outbox.enqueue(req('a'))
    await outbox.enqueue(req('b'))
    await outbox.flush()
    expect(sent).toEqual(['a'])
    expect(outbox.getState().pending.map(i => i.dedupeKey)).toEqual(['a', 'b'])
  })

  it.each([401, 408, 429, 500])('keeps %i in the queue for retry', async status => {
    const { outbox } = setup(() => Promise.reject(problem(status)))
    await outbox.enqueue(req('a'))
    await outbox.flush()
    expect(outbox.getState().pending).toHaveLength(1)
    expect(outbox.getState().needsAttention).toHaveLength(0)
  })

  it('moves other 4xx answers to needs-attention and carries on with the next item', async () => {
    const sent: string[] = []
    const { outbox } = setup(async item => {
      sent.push(item.dedupeKey)
      if (item.dedupeKey === 'a') throw problem(422)
    })
    await outbox.enqueue(req('a'))
    await outbox.enqueue(req('b'))
    await outbox.flush()
    expect(sent).toEqual(['a', 'b'])
    const [failed] = outbox.getState().needsAttention
    expect(failed).toMatchObject({ dedupeKey: 'a', status: 422, code: 'validation-failed', conflict: false })
    expect(outbox.getState().pending).toEqual([])
  })

  it('flags a 409 (baseVersion) conflict', async () => {
    const { outbox } = setup(() => Promise.reject(problem(409, 'version-conflict')))
    await outbox.enqueue(req('a'))
    await outbox.flush()
    expect(outbox.getState().needsAttention[0]).toMatchObject({ status: 409, conflict: true })
  })

  it('retries a refused item with the same Idempotency-Key', async () => {
    const { outbox } = setup(() => Promise.reject(problem(403, 'permission-denied')))
    const item = await outbox.enqueue(req('a'))
    await outbox.flush()
    outbox.retry(item.id)
    expect(outbox.getState().pending[0]!.idempotencyKey).toBe(item.idempotencyKey)
    expect(outbox.getState().needsAttention).toEqual([])
  })

  it('dedupes the same record: a double tap keeps one item and one key', async () => {
    const { outbox } = setup(offline)
    const first = await outbox.enqueue(req('attendance:s1:2026-12-02', { marks: [1] }))
    const second = await outbox.enqueue(req('attendance:s1:2026-12-02', { marks: [1] }))
    expect(outbox.getState().pending).toHaveLength(1)
    expect(second.idempotencyKey).toBe(first.idempotencyKey)
  })

  it('dedupes concurrent taps', async () => {
    const { outbox } = setup(offline)
    await Promise.all([outbox.enqueue(req('r', { x: 1 })), outbox.enqueue(req('r', { x: 1 }))])
    expect(outbox.getState().pending).toHaveLength(1)
  })

  it('replaces a changed register in place with a new key', async () => {
    const { outbox } = setup(offline)
    const first = await outbox.enqueue(req('attendance:s1:2026-12-02', { marks: [1] }))
    await outbox.enqueue(req('other'))
    const changed = await outbox.enqueue(req('attendance:s1:2026-12-02', { marks: [2] }))
    const pending = outbox.getState().pending
    expect(pending.map(i => i.dedupeKey)).toEqual(['attendance:s1:2026-12-02', 'other'])
    expect(pending[0]!.body).toEqual({ marks: [2] })
    expect(changed.idempotencyKey).not.toBe(first.idempotencyKey)
  })

  describe('owner (person who queued the write)', () => {
    it('tags each item with the signed-in person', async () => {
      const { outbox } = setup(offline)
      const item = await outbox.enqueue(req('a'))
      expect(item.ownerId).toBe('teacher-a')
    })

    it('refuses to queue while signed out', async () => {
      const { outbox, signInAs } = setup(offline)
      signInAs(null)
      await expect(outbox.enqueue(req('a'))).rejects.toThrow()
    })

    it("never sends another person's items and leaves them untouched", async () => {
      const sent: string[] = []
      let online = false
      const { outbox, signInAs } = setup(async item => {
        if (!online) throw new NetworkError('offline')
        sent.push(`${item.ownerId}:${item.dedupeKey}`)
      })
      const mine = await outbox.enqueue(req('a'))
      signInAs('teacher-b') // session expired, a colleague signs in on the same phone
      await outbox.enqueue(req('b'))
      online = true
      await outbox.flush({ force: true })
      expect(sent).toEqual(['teacher-b:b'])
      expect(outbox.getState().pending).toEqual([mine])
      expect(viewFor(outbox.getState(), 'teacher-b')).toMatchObject({ pending: [], otherOwners: 1 })

      signInAs('teacher-a') // the owner returns: their item goes with their own session
      await outbox.flush({ force: true })
      expect(sent).toEqual(['teacher-b:b', 'teacher-a:a'])
    })

    it('dedupes per person: the same register queued by two people stays two items', async () => {
      const { outbox, signInAs } = setup(offline)
      await outbox.enqueue(req('attendance:s1:2026-12-02'))
      signInAs('teacher-b')
      await outbox.enqueue(req('attendance:s1:2026-12-02'))
      expect(outbox.getState().pending).toHaveLength(2)
    })

    it("discards only the signing-out person's items", async () => {
      const { outbox, signInAs } = setup(offline)
      await outbox.enqueue(req('a'))
      signInAs('teacher-b')
      await outbox.enqueue(req('b'))
      await outbox.clearOwner('teacher-b')
      expect(outbox.getState().pending.map(i => i.ownerId)).toEqual(['teacher-a'])
    })
  })
})
