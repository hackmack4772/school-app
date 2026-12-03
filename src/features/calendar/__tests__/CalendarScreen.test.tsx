import '@/shared/i18n'
import { StyleSheet } from 'react-native'
import { render, screen } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CalendarScreen } from '../screens/CalendarScreen'

let mockRole: 'parent' | 'teacher' = 'parent'
jest.mock('@/shared/permissions', () => ({
  useCurrentContext: () => ({ role: mockRole, current: { schoolId: 'school-1' } }),
}))

const API = 'http://localhost:3000/api/v1'
const aarav = { studentId: 'student-1', displayName: 'Aarav' }
const diya = { studentId: 'student-2', displayName: 'Diya' }
const event = (over: object) => ({
  kind: 'event',
  eventKind: 'exam',
  eventId: 'e1',
  title: 'Half-yearly exams',
  description: null,
  startsOn: '2026-12-14',
  endsOn: '2026-12-18',
  startsAt: null,
  endsAt: null,
  audience: { kind: 'grade', id: 'g9', label: 'Class 9' },
  location: 'Main hall',
  status: 'active',
  cancelledReason: null,
  children: [aarav],
  ...over,
})
const items = [
  { kind: 'holiday', date: '2026-12-25', name: 'Christmas', children: [aarav, diya] },
  event({}),
  event({
    eventId: 'e2',
    eventKind: 'ptm',
    title: 'Parent-teacher meeting',
    startsOn: '2027-01-09',
    endsOn: '2027-01-09',
    startsAt: '10:00',
    endsAt: '12:00',
    children: [aarav, diya],
  }),
  event({
    eventId: 'e3',
    eventKind: 'trip',
    title: 'Zoo trip',
    startsOn: '2027-01-15',
    endsOn: '2027-01-15',
    status: 'cancelled',
    cancelledReason: 'Heavy rain expected',
    children: [diya],
  }),
]
const answering = (body: unknown) =>
  jest.fn(async () => ({ ok: true, status: 200, json: async () => body })) as unknown as typeof fetch

function renderScreen() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <CalendarScreen />
    </QueryClientProvider>,
  )
}

describe('CalendarScreen', () => {
  beforeEach(() => {
    mockRole = 'parent'
    globalThis.fetch = answering({ items })
  })

  it('groups the next 90 days by month with a multi-day event and a holiday (parent route)', async () => {
    await renderScreen()
    expect(await screen.findByText('December 2026')).toBeTruthy()
    expect(screen.getByText('January 2027')).toBeTruthy()
    expect(screen.getByText('Half-yearly exams')).toBeTruthy()
    expect(screen.getByText(/14 Dec – .*18 Dec · All day/)).toBeTruthy()
    expect(screen.getByText('Exam')).toBeTruthy()
    expect(screen.getAllByText('Main hall')).toHaveLength(3)
    expect(screen.getByTestId('calendar-holiday-2026-12-25')).toBeTruthy()
    expect(screen.getByText('Holiday')).toBeTruthy()
    const url = String((globalThis.fetch as jest.Mock).mock.calls[0][0])
    expect(url).toMatch(new RegExp(`^${API}/me/calendar\\?from=\\d{4}-\\d{2}-\\d{2}&to=\\d{4}-\\d{2}-\\d{2}$`))
  })

  it('labels each item with the children it is for, for a parent of two', async () => {
    await renderScreen()
    expect(await screen.findAllByText('For Aarav, Diya')).toHaveLength(2) // holiday and the meeting
    expect(screen.getByText('For Aarav')).toBeTruthy()
    expect(screen.getByText('For Diya')).toBeTruthy()
  })

  it('strikes through a cancelled event and shows the reason', async () => {
    await renderScreen()
    const title = await screen.findByTestId('calendar-title-e3')
    expect(StyleSheet.flatten(title.props.style).textDecorationLine).toBe('line-through')
    expect(StyleSheet.flatten(screen.getByTestId('calendar-title-e2').props.style).textDecorationLine).toBeUndefined()
    expect(screen.getByText('Cancelled: Heavy rain expected')).toBeTruthy()
  })

  it('reads the school calendar for a teacher, without children labels', async () => {
    mockRole = 'teacher'
    await renderScreen()
    expect(await screen.findByText('Half-yearly exams')).toBeTruthy()
    expect(screen.queryByText(/^For /)).toBeNull()
    expect(String((globalThis.fetch as jest.Mock).mock.calls[0][0])).toMatch(
      new RegExp(`^${API}/schools/school-1/calendar\\?from=`),
    )
  })

  it('shows the empty state when nothing is coming up', async () => {
    globalThis.fetch = answering({ items: [] })
    await renderScreen()
    expect(await screen.findByText('Nothing coming up')).toBeTruthy()
  })
})
