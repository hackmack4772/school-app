import '@/shared/i18n'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { outbox } from '@/shared/offline'
import { leaveKey, type LeaveRequest } from '../api'
import { LeaveScreen } from '../screens/LeaveScreen'

jest.mock('expo-crypto', () => ({ randomUUID: () => 'uuid-1' })) // the native module gives no ids in jest
jest.mock('@/shared/auth/session', () => ({ currentPersonId: () => 'parent-1', onSignOut: () => {} }))
jest.mock('@/shared/auth', () => ({ useAuth: () => ({ personId: 'parent-1' }) }))
jest.mock('@/shared/permissions', () => ({
  useCurrentContext: () => ({ child: { studentId: 'student-1', displayName: 'Aarav Sharma', sectionName: '9-B' } }),
  childLabel: (c: { displayName: string }) => c.displayName,
}))

const offline = () => jest.fn(() => Promise.reject(new TypeError('Network request failed')))
const answering = (body: unknown) =>
  jest.fn(async () => ({ ok: true, status: 200, json: async () => body })) as unknown as typeof fetch
const request = (over: Partial<LeaveRequest>): LeaveRequest => ({
  id: 'l1',
  studentId: 'student-1',
  from: '2026-12-08',
  to: '2026-12-09',
  reason: 'Family wedding',
  status: 'pending',
  createdAt: '2026-12-03T04:00:00Z',
  ...over,
})

function renderScreen() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <LeaveScreen />
    </QueryClientProvider>,
  )
}

async function fill(from: string, to: string, reason: string) {
  await fireEvent.changeText(screen.getByTestId('leave-from'), from)
  await fireEvent.changeText(screen.getByTestId('leave-to'), to)
  await fireEvent.changeText(screen.getByTestId('leave-reason'), reason)
  await fireEvent.press(screen.getByTestId('leave-submit'))
}

describe('LeaveScreen', () => {
  beforeEach(async () => {
    await outbox.clearOwner('parent-1')
    globalThis.fetch = offline()
  })

  it('shows the child’s requests with their status', async () => {
    globalThis.fetch = answering({
      items: [request({}), request({ id: 'l2', status: 'approved' }), request({ id: 'l3', status: 'rejected' })],
    })
    await renderScreen()
    expect(await screen.findByText('Pending')).toBeTruthy()
    expect(screen.getByText('Approved')).toBeTruthy()
    expect(screen.getByText('Rejected')).toBeTruthy()
    expect(globalThis.fetch).toHaveBeenCalledWith(
      'http://localhost:3000/api/v1/me/children/student-1/leave-requests',
      expect.anything(),
    )
  })

  it('has a placeholder on every field', async () => {
    await renderScreen()
    for (const id of ['leave-from', 'leave-to', 'leave-reason'])
      expect(screen.getByTestId(id).props.placeholder).toBeTruthy()
  })

  it('queues the request in the outbox with an idempotency key and the contract body', async () => {
    await renderScreen()
    await fill('2026-12-08', '2026-12-09', ' Family wedding ')

    await waitFor(() => expect(outbox.getState().pending).toHaveLength(1))
    const [item] = outbox.getState().pending
    expect(item!.method).toBe('POST')
    expect(item!.path).toBe('/me/children/student-1/leave-requests')
    expect(item!.body).toEqual({ from: '2026-12-08', to: '2026-12-09', reason: 'Family wedding' })
    expect(item!.dedupeKey).toBe(leaveKey('student-1', '2026-12-08', '2026-12-09'))
    expect(item!.idempotencyKey).toBeTruthy()
    expect(item!.ownerId).toBe('parent-1')
    expect(await screen.findByTestId('leave-queued-2026-12-08')).toBeTruthy()
  })

  it('checks the dates and the reason before queueing', async () => {
    await renderScreen()
    await fill('2026-12-09', '2026-12-08', '  ')

    expect(screen.getByText('The end date is before the start date')).toBeTruthy()
    expect(screen.getByText('Enter a reason')).toBeTruthy()
    expect(outbox.getState().pending).toHaveLength(0)
  })
})
