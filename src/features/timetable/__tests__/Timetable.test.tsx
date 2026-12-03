import '@/shared/i18n'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { router } from 'expo-router'
import type { TimetableEntry, TodayEntry } from '../api'
import { TodayCard } from '../components/TodayCard'
import { ChildTimetableScreen } from '../screens/ChildTimetableScreen'

jest.mock('@/shared/permissions', () => ({
  P: { sectionRead: 'acad.section.read', attendanceMark: 'attendance.section.mark' },
  usePermission: () => true,
  useCurrentContext: () => ({
    current: { schoolId: 'school-1' },
    children: [{ studentId: 'student-1', displayName: 'Aarav Sharma', sectionName: '9-B' }],
  }),
  childLabel: (c: { displayName: string }) => c.displayName,
}))

const API = 'http://localhost:3000/api/v1'
const entry = (over: Partial<TodayEntry>): TodayEntry => ({
  weekday: 4,
  periodId: 'p1',
  periodLabel: '1',
  startsAt: '08:00',
  endsAt: '08:45',
  groupId: 'g1',
  groupName: '9-B',
  courseId: 'c1',
  subjectName: 'Mathematics',
  sectionId: 's1',
  sectionName: '9-B',
  roomId: 'r1',
  roomName: '101',
  teachers: [{ membershipId: 'm1', displayName: 'Meera Iyer' }],
  ...over,
})
const answering = (body: unknown) =>
  jest.fn(async () => ({ ok: true, status: 200, json: async () => body })) as unknown as typeof fetch
const today = (entries: TodayEntry[]) => ({ date: '2026-12-03', weekday: 4, entries })
const week = (entries: TimetableEntry[]) => ({
  studentId: 'student-1',
  displayName: 'Aarav Sharma',
  sectionId: 's1',
  sectionName: '9-B',
  date: '2026-11-30', // a Monday
  entries,
})

function renderWith(node: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>)
}

afterEach(() => jest.useRealTimers())

describe('TodayCard', () => {
  it('lists today’s periods in time order and highlights the one running now', async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 3, 9, 10) }) // Thursday 09:10
    globalThis.fetch = answering(
      today([
        entry({ periodId: 'p2', periodLabel: '2', startsAt: '08:50', endsAt: '09:35', subjectName: 'Science' }),
        entry({}),
        entry({
          periodId: 'p3',
          periodLabel: '3',
          startsAt: '09:40',
          endsAt: '10:25',
          groupName: 'French',
          roomName: null,
        }),
      ]),
    )
    await renderWith(<TodayCard />)

    expect(await screen.findByText('Science')).toBeTruthy()
    expect(screen.getByTestId('today-p2-now')).toBeTruthy()
    expect(screen.queryByTestId('today-p1-now')).toBeNull()
    expect(screen.queryByTestId('today-p3-now')).toBeNull()
    expect(screen.getByTestId('today-p2').props.accessibilityState).toEqual({ selected: true })
    expect(screen.getAllByText('9-B · Room 101')).toHaveLength(2)
    expect(screen.getByText('9-B · French')).toBeTruthy()
    const order = screen.getAllByText(/^Period \d$/).map(n => n.props.children)
    expect(order).toEqual(['Period 1', 'Period 2', 'Period 3'])
    expect(globalThis.fetch).toHaveBeenCalledWith(`${API}/schools/school-1/timetable/me/today`, expect.anything())
  })

  it('in period mode offers the register per lesson and labels substitute and covered lessons', async () => {
    const push = jest.spyOn(router, 'push').mockImplementation(() => {})
    globalThis.fetch = answering(
      today([
        entry({ attendanceMarked: false }),
        entry({
          periodId: 'p2',
          startsAt: '08:50',
          endsAt: '09:35',
          groupId: 'g2',
          attendanceMarked: true,
          substitute: true,
          originalTeacher: { membershipId: 'm9', displayName: 'Suresh Rao' },
        }),
        entry({
          periodId: 'p3',
          startsAt: '09:40',
          endsAt: '10:25',
          attendanceMarked: false,
          coveredBy: { membershipId: 'm7', displayName: 'Anita Das' },
        }),
        entry({ periodId: 'p4', startsAt: '10:30', endsAt: '11:15', attendanceMarked: null }), // daily-mode class: no register here
      ]),
    )
    await renderWith(<TodayCard />)

    expect(await screen.findByText('Mark attendance')).toBeTruthy()
    expect(screen.getByText('Marked')).toBeTruthy()
    expect(screen.getByText('9-B · Room 101 · Substituting for Suresh Rao')).toBeTruthy()
    expect(screen.getByText('9-B · Room 101 · Covered by Anita Das')).toBeTruthy()
    expect(screen.queryByTestId('today-p3-mark')).toBeNull()
    expect(screen.queryByTestId('today-p4-mark')).toBeNull()

    await fireEvent.press(screen.getByTestId('today-p2-mark'))
    expect(push).toHaveBeenCalledWith({
      pathname: '/attendance/period/[date]/[periodId]/[groupId]',
      params: { date: '2026-12-03', periodId: 'p2', groupId: 'g2' },
    })
  })

  it('says so on a day off', async () => {
    globalThis.fetch = answering(today([]))
    await renderWith(<TodayCard />)
    expect(await screen.findByText('No classes today')).toBeTruthy()
  })
})

describe('ChildTimetableScreen', () => {
  it('groups the week by weekday and shows each period’s teacher and room', async () => {
    globalThis.fetch = answering(
      week([
        entry({
          weekday: 3,
          periodId: 'p1',
          subjectName: 'Science',
          teachers: [{ membershipId: 'm2', displayName: 'Ravi Kumar' }],
          roomName: 'Lab 2',
        }),
        entry({
          weekday: 1,
          periodId: 'p2',
          startsAt: '08:50',
          endsAt: '09:35',
          subjectName: 'English',
          roomName: null,
        }),
        entry({ weekday: 1 }),
      ]),
    )
    await renderWith(<ChildTimetableScreen studentId="student-1" />)

    expect(await screen.findByText('Mathematics')).toBeTruthy()
    expect(screen.getByText('Aarav Sharma')).toBeTruthy()
    expect(screen.getByTestId('timetable-day-1').props.accessibilityState).toEqual({ selected: true })
    expect(screen.getByText('Mon')).toBeTruthy()
    expect(screen.getByText('Wed')).toBeTruthy()
    expect(screen.getByText('Meera Iyer · Room 101')).toBeTruthy()
    expect(screen.getByText('Meera Iyer')).toBeTruthy() // no room: teacher only
    expect(screen.queryByText('Science')).toBeNull()

    await fireEvent.press(screen.getByTestId('timetable-day-3'))
    expect(screen.getByText('Science')).toBeTruthy()
    expect(screen.getByText('Ravi Kumar · Room Lab 2')).toBeTruthy()
    expect(screen.queryByText('Mathematics')).toBeNull()
    expect(globalThis.fetch).toHaveBeenCalledWith(`${API}/me/children/student-1/timetable`, expect.anything())
  })
})
