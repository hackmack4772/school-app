import '@/shared/i18n'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { outbox } from '@/shared/offline'
import { periodKey, type PeriodRegister, type Register } from '../api'
import { today } from '../hooks'
import { AttendanceRegisterScreen } from '../screens/AttendanceRegisterScreen'
import { PeriodRegisterScreen } from '../screens/PeriodRegisterScreen'

jest.mock('@/shared/auth/session', () => ({ currentPersonId: () => 'teacher-1', onSignOut: () => {} }))
jest.mock('@/shared/auth', () => ({ useAuth: () => ({ personId: 'teacher-1' }) }))
jest.mock('@/shared/permissions', () => ({
  useCurrentContext: () => ({ current: { schoolId: 'school-1', permissions: ['attendance.section.mark'] } }),
}))

const [AARAV, ROHAN] = ['student-1', 'student-2']
const DATE = '2026-12-03'
const student = (studentId: string, displayName: string, rollNumber: number) => ({
  studentId,
  displayName,
  firstName: displayName.split(' ')[0]!,
  lastName: displayName.split(' ')[1]!,
  rollNumber,
  admissionNumber: `GPS-${rollNumber}`,
  status: null,
  code: null,
})
const lesson = (over: Partial<PeriodRegister> = {}): PeriodRegister => ({
  date: DATE,
  periodId: 'p1',
  periodLabel: '1',
  startsAt: '08:00',
  endsAt: '08:45',
  groupId: 'g1',
  groupName: '9-B',
  sectionId: 's1',
  sectionName: '9-B',
  subjectName: 'Mathematics',
  roomName: '101',
  teachers: [{ membershipId: 'm1', displayName: 'Suresh Rao' }],
  substitute: null,
  periodMode: true,
  canMark: true,
  locked: false,
  open: true,
  markedAt: null,
  markedBy: null,
  students: [student(AARAV, 'Aarav Sharma', 1), student(ROHAN, 'Rohan Verma', 2)],
  ...over,
})

const offline = () => jest.fn(() => Promise.reject(new TypeError('Network request failed')))
const answering = (body: unknown, status = 200) =>
  jest.fn(async () => ({
    ok: status < 400,
    status,
    headers: { get: () => 'application/problem+json' },
    json: async () => body,
  })) as unknown as typeof fetch
const isSelected = (id: string) => screen.getByTestId(id).props.accessibilityState?.selected

function renderWith(node: React.ReactElement, seed?: (c: QueryClient) => void) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  seed?.(client)
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>)
}
const renderPeriod = (cached?: PeriodRegister) =>
  renderWith(<PeriodRegisterScreen date={DATE} periodId="p1" groupId="g1" />, c => {
    if (cached) c.setQueryData(['attendance', 'period', 'school-1', DATE, 'p1', 'g1'], cached)
  })

describe('PeriodRegisterScreen', () => {
  beforeEach(async () => {
    await outbox.clearOwner('teacher-1')
    globalThis.fetch = offline()
  })

  it('loads the lesson with its header and saved statuses', async () => {
    const saved = lesson({
      markedAt: '2026-12-03T02:40:00Z',
      markedBy: { membershipId: 'm1', displayName: 'Suresh Rao' },
    })
    saved.students[1]!.status = 'absent'
    globalThis.fetch = answering(saved)
    await renderPeriod()

    await screen.findByTestId(`mark-${ROHAN}-absent`)
    expect(globalThis.fetch).toHaveBeenCalledWith(
      `http://localhost:3000/api/v1/schools/school-1/attendance/periods/${DATE}/p1/g1`,
      expect.anything(),
    )
    expect(screen.getByText('Mathematics')).toBeTruthy()
    expect(screen.getByText(/9-B · Period 1 · .* · Room 101/)).toBeTruthy()
    expect(isSelected(`mark-${ROHAN}-absent`)).toBe(true)
    expect(isSelected(`mark-${AARAV}-present`)).toBe(true)
    expect(screen.getByTestId('submitted-at')).toBeTruthy()
    expect(screen.getByText('Marked by Suresh Rao')).toBeTruthy()
    expect(screen.queryByTestId('period-substitute')).toBeNull()
  })

  it('labels a substitute lesson with the original teacher', async () => {
    await renderPeriod(lesson({ substitute: { membershipId: 'm2', displayName: 'Kavita Rao' } }))
    expect(await screen.findByText('Substitute: Kavita Rao')).toBeTruthy()
    expect(screen.getByText('Substituting for Suresh Rao')).toBeTruthy()
  })

  it('saves with no network through the outbox as a PUT, once for double taps, keeping unchanged codes', async () => {
    const coded = lesson()
    coded.students[1] = { ...coded.students[1]!, status: 'late', code: 'BUS' }
    await renderPeriod(coded)
    await fireEvent.press(await screen.findByTestId(`mark-${AARAV}-absent`))
    await fireEvent.press(screen.getByTestId('save-period-register'))
    await fireEvent.press(screen.getByTestId('save-period-register'))

    expect(await screen.findByText('Saved on phone, will send when online')).toBeTruthy()
    expect(screen.getByTestId('register-pending')).toBeTruthy()
    await waitFor(() => expect(outbox.getState().pending).toHaveLength(1))
    const [item] = outbox.getState().pending
    expect(item!.method).toBe('PUT')
    expect(item!.path).toBe(`/schools/school-1/attendance/periods/${DATE}/p1/g1`)
    expect(item!.dedupeKey).toBe(periodKey(DATE, 'p1', 'g1'))
    expect(item!.body).toEqual({
      marks: [
        { studentId: AARAV, status: 'absent' },
        { studentId: ROHAN, status: 'late', code: 'BUS' },
      ],
    })
  })

  it('shows the unsent save as the current state', async () => {
    await outbox.enqueue({
      method: 'PUT',
      path: `/schools/school-1/attendance/periods/${DATE}/p1/g1`,
      body: { marks: [{ studentId: ROHAN, status: 'late' }] },
      dedupeKey: periodKey(DATE, 'p1', 'g1'),
      label: 'Attendance',
    })
    await renderPeriod(lesson())
    expect(await screen.findByTestId('register-pending')).toBeTruthy()
    expect(isSelected(`mark-${ROHAN}-late`)).toBe(true)
  })

  it('is read-only when locked', async () => {
    const locked = lesson({ locked: true })
    locked.students[0]!.status = 'absent'
    await renderPeriod(locked)
    expect(await screen.findByTestId('locked-notice')).toBeTruthy()
    expect(screen.getByTestId(`status-${AARAV}-absent`)).toBeTruthy()
    expect(screen.queryByTestId('save-period-register')).toBeNull()
    expect(screen.queryByText('Mark all present')).toBeNull()
  })

  it.each([
    [{ open: false }, 'This lesson opens for marking 10 minutes before it starts.'],
    [{ periodMode: false }, 'This class takes a daily register, not attendance by period.'],
    [{}, 'You can see this lesson but only its teacher or substitute can mark it.'],
  ])('is read-only with the reason when it cannot be marked now (%j)', async (over, note) => {
    await renderPeriod(lesson({ ...over, canMark: false }))
    expect(await screen.findByText(note)).toBeTruthy()
    expect(screen.queryByTestId('locked-notice')).toBeNull()
    expect(screen.queryByTestId('save-period-register')).toBeNull()
    expect(screen.queryByTestId(`mark-${AARAV}-absent`)).toBeNull()
  })
})

describe('AttendanceRegisterScreen in period mode', () => {
  const daily = (over: Partial<Register> = {}): Register => ({
    sectionId: 'section-1',
    sectionName: '9-B',
    date: today(),
    submittedAt: null,
    students: [student(AARAV, 'Aarav Sharma', 1)],
    ...over,
  })
  const renderDaily = () => renderWith(<AttendanceRegisterScreen sectionId="section-1" />)

  it('explains that the class is marked by period (register flag)', async () => {
    globalThis.fetch = answering(daily({ markingMode: 'period' }))
    await renderDaily()
    expect(await screen.findByText('This class takes attendance by period')).toBeTruthy()
    expect(screen.queryByTestId('save-register')).toBeNull()
  })

  it('explains it on a 409 period-mode answer too', async () => {
    globalThis.fetch = answering(
      { type: 'https://errors.school.example/period-mode', title: 'Period mode', status: 409 },
      409,
    )
    await renderDaily()
    expect(await screen.findByText('This class takes attendance by period')).toBeTruthy()
  })
})
