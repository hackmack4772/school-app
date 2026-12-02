import '@/shared/i18n'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { outbox } from '@/shared/offline'
import { AttendanceRegisterScreen } from '../screens/AttendanceRegisterScreen'

jest.mock('@/shared/auth/session', () => ({ currentPersonId: () => 'teacher-1', onSignOut: () => {} }))
jest.mock('@/shared/auth', () => ({ useAuth: () => ({ personId: 'teacher-1' }) }))
jest.mock('@/shared/permissions', () => ({
  useCurrentContext: () => ({ current: { schoolId: 'school-1', permissions: ['attendance.section.mark'] } }),
}))

const ABSENT = '7c9e6679-0000-4000-8000-000000000002'

async function renderScreen() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <AttendanceRegisterScreen sectionId="section-1" />
    </QueryClientProvider>,
  )
}

describe('AttendanceRegisterScreen', () => {
  beforeEach(async () => {
    await outbox.clearOwner('teacher-1')
    globalThis.fetch = jest.fn(() => Promise.reject(new TypeError('Network request failed')))
  })

  it('saves with no network, shows the pending state and queues one item for double taps', async () => {
    await renderScreen()
    await fireEvent.press(await screen.findByTestId(`mark-${ABSENT}-absent`))
    await fireEvent.press(screen.getByTestId('save-register'))
    await fireEvent.press(screen.getByTestId('save-register'))

    expect(await screen.findByText('Saved on phone, will send when online')).toBeTruthy()
    expect(screen.getByTestId('register-pending')).toBeTruthy()
    await waitFor(() => expect(outbox.getState().pending).toHaveLength(1))

    const [item] = outbox.getState().pending
    expect(item!.ownerId).toBe('teacher-1')
    expect(item!.path).toBe('/schools/school-1/sections/section-1/attendance')
    expect(item!.body).toMatchObject({ marks: expect.arrayContaining([{ studentId: ABSENT, status: 'absent' }]) })
  })
})
