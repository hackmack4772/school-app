import '@/shared/i18n'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { outbox } from '@/shared/offline'
import { sheetKey, type ExamResult, type MarkSheet, type MyMarkSheet } from '../api'
import { markError } from '../hooks'
import { ChildResultsScreen } from '../screens/ChildResultsScreen'
import { MarkSheetScreen } from '../screens/MarkSheetScreen'
import { MyMarksScreen } from '../screens/MyMarksScreen'

jest.mock('expo-crypto', () => ({ randomUUID: () => 'uuid-1' })) // the native module gives no ids in jest
jest.mock('expo-router', () => ({ router: { navigate: jest.fn() } }))
jest.mock('@/shared/auth/session', () => ({ currentPersonId: () => 'teacher-1', onSignOut: () => {} }))
jest.mock('@/shared/auth', () => ({ useAuth: () => ({ personId: 'teacher-1' }) }))
jest.mock('@/shared/permissions', () => ({
  useCurrentContext: () => ({
    current: { schoolId: 'school-1' },
    children: [{ studentId: 'student-1', displayName: 'Aarav Sharma', sectionName: '9-B' }],
  }),
  childLabel: (c: { displayName: string }) => c.displayName,
}))

const API = 'http://localhost:3000/api/v1'
const SHEET = `${API}/schools/school-1/assessment/sheets/paper-1/group-1`
type Reply = { status?: number; body?: unknown }
// Answers by "METHOD url"; anything else is a 404
const server = (routes: Record<string, Reply>) =>
  jest.fn(async (url: string, init?: { method?: string }) => {
    const r = routes[`${init?.method ?? 'GET'} ${url}`] ?? { status: 404, body: {} }
    const status = r.status ?? 200
    return { ok: status < 400, status, statusText: '', json: async () => r.body ?? {} }
  }) as unknown as typeof fetch
const problem = (code: string, detail?: unknown) => ({
  status: code === 'marks-incomplete' ? 422 : 409,
  body: { type: `https://errors.school-platform.example/${code}`, title: code, detail },
})

const header: MarkSheet['sheet'] = {
  paperId: 'paper-1',
  groupId: 'group-1',
  groupName: '9-B',
  status: 'open',
  enteredBy: [],
  submittedBy: null,
  submittedAt: null,
  verifiedBy: null,
  verifiedAt: null,
  reason: null,
}
const meera = { membershipId: 'm1', displayName: 'Meera Iyer' }
const sheet = (over: Partial<MarkSheet> = {}): MarkSheet => ({
  sheet: header,
  paper: {
    paperId: 'paper-1',
    subjectName: 'Mathematics',
    gradeName: 'Class 9',
    maxMarks: 80,
    passMarks: 27,
    examId: 'exam-1',
    examName: 'Half-Yearly 2026-27',
    examStatus: 'marks_open',
    marksFrom: '2026-12-01',
    marksUntil: '2026-12-20',
  },
  students: [
    { studentId: 's1', displayName: 'Aarav Sharma', admissionNo: 'A-101', marks: 62.5, absence: null },
    { studentId: 's2', displayName: 'Diya Patel', admissionNo: 'A-102', marks: null, absence: null },
  ],
  canEdit: true,
  canVerify: false,
  ...over,
})

function renderWith(node: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>)
}

beforeEach(async () => {
  await outbox.clearOwner('teacher-1')
})

describe('markError', () => {
  it('accepts empty, whole and half marks inside 0..max only', () => {
    expect(markError('', 80)).toBeNull()
    expect(markError('42.5', 80)).toBeNull()
    expect(markError('80', 80)).toBeNull()
    expect(markError('80.5', 80)).toBe('exams:outOfRange')
    expect(markError('-1', 80)).toBe('exams:outOfRange')
    expect(markError('4x', 80)).toBe('exams:outOfRange')
    expect(markError('42.3', 80)).toBe('exams:halfSteps')
  })
})

describe('MyMarksScreen', () => {
  it('lists the teacher’s sheets with progress and status', async () => {
    const item: MyMarkSheet = {
      examId: 'exam-1',
      examName: 'Half-Yearly',
      marksFrom: '2026-12-01',
      marksUntil: '2026-12-20',
      paperId: 'paper-1',
      subjectName: 'Mathematics',
      gradeName: 'Class 9',
      date: null,
      groupId: 'group-1',
      groupName: '9-B',
      status: 'submitted',
      entered: 30,
      total: 30,
    }
    globalThis.fetch = server({
      [`GET ${API}/schools/school-1/assessment/my-mark-sheets`]: { body: { items: [item] } },
    })
    await renderWith(<MyMarksScreen />)
    expect(await screen.findByText('Mathematics · 9-B')).toBeTruthy()
    expect(screen.getByText(/^Half-Yearly · 30 of 30 entered · until /)).toBeTruthy()
    expect(screen.getByText('Submitted')).toBeTruthy()
  })
})

describe('MarkSheetScreen', () => {
  it('checks the range, queues a partial save with marks and absences', async () => {
    globalThis.fetch = server({ [`GET ${SHEET}`]: { body: sheet() } })
    await renderWith(<MarkSheetScreen paperId="paper-1" groupId="group-1" />)
    expect(await screen.findByDisplayValue('62.5')).toBeTruthy()
    expect(screen.getByText('Out of 80 · pass 27')).toBeTruthy()

    await fireEvent.changeText(screen.getByTestId('marks-s1'), '81')
    expect(screen.getByText('Enter a number from 0 to 80')).toBeTruthy()
    expect(screen.getByTestId('marks-save').props.accessibilityState.disabled).toBe(true)

    globalThis.fetch = jest.fn(() => Promise.reject(new TypeError('Network request failed'))) // offline
    await fireEvent.changeText(screen.getByTestId('marks-s1'), '70')
    await fireEvent.press(screen.getByTestId('absence-s2-ML'))
    await fireEvent.press(screen.getByTestId('marks-save'))

    await waitFor(() => expect(outbox.getState().pending).toHaveLength(1))
    const [queued] = outbox.getState().pending
    expect(queued!.method).toBe('PUT')
    expect(queued!.path).toBe('/schools/school-1/assessment/sheets/paper-1/group-1')
    expect(queued!.body).toEqual({
      marks: [
        { studentId: 's1', marks: 70 },
        { studentId: 's2', absence: 'ML' },
      ],
    })
    expect(queued!.dedupeKey).toBe(sheetKey('paper-1', 'group-1'))
    expect(await screen.findByTestId('sheet-pending')).toBeTruthy()
  })

  it('sends the marks, then submits; an incomplete sheet names the students missing', async () => {
    globalThis.fetch = server({
      [`GET ${SHEET}`]: { body: sheet() },
      [`PUT ${SHEET}`]: { body: {} },
      [`POST ${SHEET}/submit`]: problem('marks-incomplete', { missing: ['s2'] }),
    })
    await renderWith(<MarkSheetScreen paperId="paper-1" groupId="group-1" />)
    await fireEvent.press(await screen.findByTestId('marks-submit'))

    expect(await screen.findByText(/Some students have no marks/)).toBeTruthy()
    expect(screen.getByTestId('marks-s2-missing')).toBeTruthy()
    expect(screen.queryByTestId('marks-s1-missing')).toBeNull()
    const calls = (globalThis.fetch as jest.Mock).mock.calls.map(([u, i]) => `${i?.method ?? 'GET'} ${u}`)
    expect(calls.indexOf(`PUT ${SHEET}`)).toBeLessThan(calls.indexOf(`POST ${SHEET}/submit`))
    const submit = (globalThis.fetch as jest.Mock).mock.calls.find(([u]) => u === `${SHEET}/submit`)
    expect(submit[1].headers['Idempotency-Key']).toBeTruthy()
  })

  it('shows the send-back reason and flags rows the server called invalid', async () => {
    globalThis.fetch = server({
      [`GET ${SHEET}`]: { body: sheet({ sheet: { ...header, reason: 'Recheck question 4' } }) },
      [`PUT ${SHEET}`]: { body: {} },
      [`POST ${SHEET}/submit`]: {
        status: 422,
        body: problem('invalid-marks', { problems: [{ studentId: 's1', problem: 'out-of-range' }] }).body,
      },
    })
    await renderWith(<MarkSheetScreen paperId="paper-1" groupId="group-1" />)
    expect(await screen.findByText('Sent back: Recheck question 4')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('marks-submit'))
    expect(await screen.findByText(/Some marks are not valid/)).toBeTruthy()
    expect(screen.getByText('Check this mark')).toBeTruthy()
  })

  it('explains a closed marks window', async () => {
    globalThis.fetch = server({
      [`GET ${SHEET}`]: { body: sheet() },
      [`PUT ${SHEET}`]: problem('marks-window-closed'),
    })
    await renderWith(<MarkSheetScreen paperId="paper-1" groupId="group-1" />)
    await fireEvent.press(await screen.findByTestId('marks-submit'))
    expect(await screen.findByText(/The marks window for this exam is closed/)).toBeTruthy()
  })

  it('is read-only once submitted', async () => {
    globalThis.fetch = server({
      [`GET ${SHEET}`]: {
        body: sheet({ sheet: { ...header, status: 'submitted', submittedBy: meera, enteredBy: [meera] } }),
      },
    })
    await renderWith(<MarkSheetScreen paperId="paper-1" groupId="group-1" />)
    expect(await screen.findByTestId('sheet-readonly')).toBeTruthy()
    expect(screen.getByText('Submitted by Meera Iyer')).toBeTruthy()
    expect(screen.getByText('62.5 / 80')).toBeTruthy()
    expect(screen.queryByTestId('marks-s1')).toBeNull()
    expect(screen.queryByTestId('marks-submit')).toBeNull()
  })
})

describe('ChildResultsScreen', () => {
  it('shows each published exam with overall and per-subject results', async () => {
    const result: ExamResult = {
      examId: 'exam-1',
      examName: 'Half-Yearly 2026-27',
      publishedAt: '2026-12-22T10:00:00Z',
      outOfDate: true,
      percent: 78.5,
      grade: 'B1',
      passed: true,
      papers: [
        { subjectName: 'Mathematics', marks: 62.5, maxMarks: 80, absence: null, grade: 'B1', passed: true },
        { subjectName: 'Science', marks: null, maxMarks: 80, absence: 'AB', grade: 'E', passed: false },
      ],
    }
    globalThis.fetch = server({ [`GET ${API}/me/children/student-1/results`]: { body: { items: [result] } } })
    await renderWith(<ChildResultsScreen studentId="student-1" />)

    expect(await screen.findByText('Half-Yearly 2026-27')).toBeTruthy()
    expect(screen.getByText('Aarav Sharma')).toBeTruthy()
    expect(screen.getByTestId('result-exam-1-percent')).toBeTruthy()
    expect(screen.getByText('Grade B1')).toBeTruthy()
    expect(screen.getByText('Passed')).toBeTruthy()
    expect(screen.getByTestId('result-exam-1-outdated')).toBeTruthy()
    expect(screen.getByText('62.5 / 80')).toBeTruthy()
    expect(screen.getByText('Absent · Not passed')).toBeTruthy()
  })

  it('says when nothing is published yet', async () => {
    globalThis.fetch = server({ [`GET ${API}/me/children/student-1/results`]: { body: { items: [] } } })
    await renderWith(<ChildResultsScreen studentId="student-1" />)
    expect(await screen.findByText('No results yet')).toBeTruthy()
  })
})
