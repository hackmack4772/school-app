import '@/shared/i18n'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { outbox } from '@/shared/offline'
import { registerKey, STATUSES, type Register } from '../api'
import { today } from '../hooks'
import { AttendanceRegisterScreen } from '../screens/AttendanceRegisterScreen'

jest.mock('@/shared/auth/session', () => ({ currentPersonId: () => 'teacher-1', onSignOut: () => {} }))
jest.mock('@/shared/auth', () => ({ useAuth: () => ({ personId: 'teacher-1' }) }))
jest.mock('@/shared/permissions', () => ({
  useCurrentContext: () => ({ current: { schoolId: 'school-1', permissions: ['attendance.section.mark'] } }),
}))

const [AARAV, ROHAN, MEERA] = ['student-1', 'student-2', 'student-3']
const student = (studentId: string, displayName: string, rollNumber: number) => {
  const [firstName = '', lastName = ''] = displayName.split(' ')
  return { studentId, displayName, firstName, lastName, rollNumber, admissionNumber: `GPS-${rollNumber}`, status: null }
}
const register = (over: Partial<Register> = {}): Register => ({
  sectionId: 'section-1',
  sectionName: '9-B',
  date: today(),
  submittedAt: null,
  students: [student(AARAV, 'Aarav Sharma', 1), student(ROHAN, 'Rohan Verma', 2), student(MEERA, 'Meera Patel', 3)],
  ...over,
})

const offline = () => jest.fn(() => Promise.reject(new TypeError('Network request failed')))
const answering = (body: unknown) =>
  jest.fn(async () => ({ ok: true, status: 200, json: async () => body })) as unknown as typeof fetch
const isSelected = (id: string) => screen.getByTestId(id).props.accessibilityState?.selected

// cached = a register fetched earlier (the query cache keeps it while offline)
async function renderScreen(cached?: Register) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  if (cached) client.setQueryData(['attendance', 'register', 'school-1', 'section-1', today()], cached)
  return render(
    <QueryClientProvider client={client}>
      <AttendanceRegisterScreen sectionId="section-1" />
    </QueryClientProvider>,
  )
}

describe('AttendanceRegisterScreen', () => {
  beforeEach(async () => {
    await outbox.clearOwner('teacher-1')
    globalThis.fetch = offline()
  })

  it('loads the register from the API with saved statuses preselected and the submitted time', async () => {
    const saved = register({ submittedAt: '2026-07-06T03:45:00Z' })
    saved.students[1]!.status = 'absent'
    saved.students[2]!.status = 'late'
    globalThis.fetch = answering(saved)
    await renderScreen()

    await screen.findByTestId(`mark-${ROHAN}-absent`)
    expect(globalThis.fetch).toHaveBeenCalledWith(
      `http://localhost:3000/api/v1/schools/school-1/sections/section-1/attendance?date=${today()}`,
      expect.anything(),
    )
    expect(isSelected(`mark-${ROHAN}-absent`)).toBe(true)
    expect(isSelected(`mark-${MEERA}-late`)).toBe(true)
    expect(isSelected(`mark-${AARAV}-present`)).toBe(true) // unmarked starts present
    expect(
      screen.getByText('1 present · 1 absent · 1 late · 0 half day · 0 leave · 0 medical leave · 0 on duty'),
    ).toBeTruthy()
    expect(screen.getByTestId('submitted-at')).toBeTruthy()
  })

  it('offline shows the cached register with the unsent save as the current state', async () => {
    await outbox.enqueue({
      method: 'POST',
      path: '/schools/school-1/sections/section-1/attendance',
      body: { date: today(), marks: [{ studentId: MEERA, status: 'leave' }] },
      dedupeKey: registerKey('section-1', today()),
      label: 'Attendance',
    })
    await renderScreen(register())

    expect(await screen.findByTestId('register-pending')).toBeTruthy()
    expect(isSelected(`mark-${MEERA}-leave`)).toBe(true)
    expect(isSelected(`mark-${ROHAN}-present`)).toBe(true)
  })

  it('saves with no network, shows the pending state and queues one item for double taps', async () => {
    await renderScreen(register())
    await fireEvent.press(await screen.findByTestId(`mark-${ROHAN}-absent`))
    await fireEvent.press(screen.getByTestId('save-register'))
    await fireEvent.press(screen.getByTestId('save-register'))

    expect(await screen.findByText('Saved on phone, will send when online')).toBeTruthy()
    expect(screen.getByTestId('register-pending')).toBeTruthy()
    await waitFor(() => expect(outbox.getState().pending).toHaveLength(1))

    const [item] = outbox.getState().pending
    expect(item!.ownerId).toBe('teacher-1')
    expect(item!.path).toBe('/schools/school-1/sections/section-1/attendance')
    expect(item!.body).toMatchObject({ marks: expect.arrayContaining([{ studentId: ROHAN, status: 'absent' }]) })
  })

  it('offers all seven statuses and keeps the everyone-present quick flow', async () => {
    await renderScreen(register())
    await screen.findByTestId(`mark-${AARAV}-present`)
    STATUSES.forEach(st => expect(screen.getByTestId(`mark-${AARAV}-${st}`)).toBeTruthy())

    await fireEvent.press(screen.getByTestId(`mark-${ROHAN}-medical_leave`))
    await fireEvent.press(screen.getByTestId(`mark-${MEERA}-on_duty`))
    expect(isSelected(`mark-${ROHAN}-medical_leave`)).toBe(true)
    await fireEvent.press(screen.getByText('Mark all present'))
    expect(isSelected(`mark-${ROHAN}-present`)).toBe(true)
    expect(isSelected(`mark-${MEERA}-present`)).toBe(true)
  })

  it('pre-fills approved leave from suggested and shows it as a tag', async () => {
    const withLeave = register()
    withLeave.students[2]!.suggested = 'leave'
    await renderScreen(withLeave)

    expect(await screen.findByTestId(`suggested-${MEERA}`)).toBeTruthy()
    expect(screen.getByText('Approved: Leave')).toBeTruthy()
    expect(isSelected(`mark-${MEERA}-leave`)).toBe(true)
    expect(screen.queryByTestId(`suggested-${ROHAN}`)).toBeNull()
    // Everyone present keeps the student on approved leave
    await fireEvent.press(screen.getByText('Mark all present'))
    expect(isSelected(`mark-${MEERA}-leave`)).toBe(true)
  })

  it('shows a locked register read-only with no save and the office correction note', async () => {
    const locked = register({ locked: true, submittedAt: '2026-07-06T03:45:00Z' })
    locked.students[1]!.status = 'half_day'
    await renderScreen(locked)

    expect(await screen.findByTestId('locked-notice')).toBeTruthy()
    expect(screen.getByText(/Ask the office for a correction/)).toBeTruthy()
    expect(screen.getByTestId('register-locked')).toBeTruthy()
    expect(screen.getByTestId(`status-${ROHAN}-half_day`)).toBeTruthy()
    expect(screen.queryByTestId(`mark-${ROHAN}-absent`)).toBeNull()
    expect(screen.queryByTestId('save-register')).toBeNull()
    expect(screen.queryByText('Mark all present')).toBeNull()
  })
})
