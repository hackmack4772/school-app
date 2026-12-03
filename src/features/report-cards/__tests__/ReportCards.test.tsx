import '@/shared/i18n'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReportCard, ReportCardItem } from '../api'
import { ChildReportCardScreen } from '../screens/ChildReportCardScreen'

jest.mock('expo-router', () => ({ router: { navigate: jest.fn() } }))
jest.mock('@/shared/permissions', () => ({
  useCurrentContext: () => ({
    children: [{ studentId: 'student-1', displayName: 'Aarav Sharma', sectionName: '9-B' }],
  }),
  childLabel: (c: { displayName: string }) => c.displayName,
}))

const API = 'http://localhost:3000/api/v1/me/children/student-1/report-cards'
// Answers GET urls; anything else is a 404
const server = (routes: Record<string, unknown>) =>
  jest.fn(async (url: string) => {
    const body = routes[url]
    const status = body === undefined ? 404 : 200
    return { ok: status < 400, status, statusText: '', json: async () => body ?? {} }
  }) as unknown as typeof fetch

const item = (over: Partial<ReportCardItem> = {}): ReportCardItem => ({
  cardId: 'card-1',
  title: 'Progress Report 2026-27',
  version: 1,
  publishedAt: '2027-03-20T10:00:00Z',
  outOfDate: false,
  ...over,
})
const card = (over: Partial<ReportCard> = {}): ReportCard => ({
  cardId: 'card-1',
  version: 1,
  superseded: false,
  title: 'Progress Report 2026-27',
  school: { name: 'Greenfield Public School', logoUrl: null, address: 'Pune' },
  year: '2026-27',
  student: { studentId: 'student-1', displayName: 'Aarav Sharma', admissionNo: 'A-101', section: '9-B', rollNo: '7' },
  columns: [{ examId: 'exam-1', examName: 'Half-Yearly' }],
  subjects: [
    {
      subjectName: 'Mathematics',
      results: [{ examId: 'exam-1', marks: 62.5, maxMarks: 80, absence: null, grade: 'B1' }],
    },
    { subjectName: 'Science', results: [{ examId: 'exam-1', marks: null, maxMarks: 80, absence: 'AB', grade: 'E' }] },
  ],
  totals: [{ examId: 'exam-1', percent: 78.5, grade: 'B1', passed: true }],
  attendance: { workingDays: 200, presentDays: 180, percent: 90 },
  coScholastic: [{ area: 'Art Education', grade: 'A' }],
  remark: 'Works hard and helps others.',
  promotion: { decision: 'promoted', note: null },
  signatures: ['Class teacher', 'Principal', 'Parent'],
  issuedAt: '2027-03-20T10:00:00Z',
  ...over,
})

function renderWith(node: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>)
}

describe('ChildReportCardScreen', () => {
  it('shows the latest card: header, exam table with totals, attendance, co-scholastic, remark, promotion', async () => {
    globalThis.fetch = server({
      [API]: { items: [item({ outOfDate: true })] },
      [`${API}/card-1`]: card(),
    })
    await renderWith(<ChildReportCardScreen studentId="student-1" />)

    expect(await screen.findByText('Greenfield Public School')).toBeTruthy()
    expect(screen.getByText('Progress Report 2026-27')).toBeTruthy()
    expect(screen.getByText('Class 9-B · Roll no. 7 · Admission no. A-101')).toBeTruthy()
    expect(screen.getByText('Half-Yearly')).toBeTruthy()
    expect(screen.getByText('62.5 / 80')).toBeTruthy()
    expect(screen.getByText('Absent')).toBeTruthy()
    expect(screen.getByTestId('report-card-total-exam-1')).toBeTruthy()
    expect(screen.getByText('Grade B1')).toBeTruthy()
    expect(screen.getByText('Passed')).toBeTruthy()
    expect(screen.getByText(/Present 180 of 200 days/)).toBeTruthy()
    expect(screen.getByText('Art Education')).toBeTruthy()
    expect(screen.getByText('Works hard and helps others.')).toBeTruthy()
    expect(screen.getByText('Promoted')).toBeTruthy()
    expect(screen.getByTestId('report-card-outdated')).toBeTruthy()
    expect(screen.queryByTestId('report-card-list')).toBeNull()
  })

  it('lists several titles, latest first, and opens the one tapped', async () => {
    globalThis.fetch = server({
      [API]: {
        items: [item({ cardId: 'card-0', title: 'Term 1 Report', publishedAt: '2026-10-01T10:00:00Z' }), item()],
      },
      [`${API}/card-1`]: card(),
      [`${API}/card-0`]: card({ cardId: 'card-0', title: 'Term 1 Report', attendance: null, remark: null }),
    })
    await renderWith(<ChildReportCardScreen studentId="student-1" />)

    expect(await screen.findByText('Works hard and helps others.')).toBeTruthy()
    expect(screen.getByTestId('report-card-item-card-1').props.accessibilityState.selected).toBe(true)
    await fireEvent.press(screen.getByTestId('report-card-item-card-0'))
    expect(await screen.findByTestId('report-card-header')).toBeTruthy()
    expect(screen.queryByTestId('report-card-attendance')).toBeNull()
    expect(screen.queryByTestId('report-card-remark')).toBeNull()
  })

  it('says when nothing is published yet', async () => {
    globalThis.fetch = server({ [API]: { items: [] } })
    await renderWith(<ChildReportCardScreen studentId="student-1" />)
    expect(await screen.findByText('No report card yet')).toBeTruthy()
  })
})
