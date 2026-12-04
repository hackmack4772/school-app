import '@/shared/i18n'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { router } from 'expo-router'
import type { AnnouncementDetail, AppNotification } from '../api'
import { AnnouncementScreen } from '../screens/AnnouncementScreen'
import { NotificationsScreen } from '../screens/NotificationsScreen'

const mockSelectChild = jest.fn()
jest.mock('../register', () => ({ registerForPush: jest.fn() })) // no push permission prompts in tests
jest.mock('expo-router', () => ({ router: { navigate: jest.fn(), push: jest.fn() } }))
// Icons render their name so the test can tell them apart (no icon font in jest)
jest.mock('@expo/vector-icons', () => {
  const { Text } = jest.requireActual('react-native')
  return { Feather: ({ name, testID }: { name: string; testID?: string }) => <Text testID={testID}>{name}</Text> }
})
jest.mock('@/shared/permissions', () => ({
  useCurrentContext: () => ({
    contexts: [{ schoolId: 'school-1', schoolName: 'Greenfield Public School' }],
    children: [{ studentId: 'student-1', schoolId: 'school-1' }],
    selectChild: mockSelectChild,
  }),
}))

const API = 'http://localhost:3000/api/v1'
const note = (over: Partial<AppNotification>): AppNotification => ({
  id: 'n1',
  kind: 'absence',
  title: 'Absence',
  body: 'Aarav (9-B) was marked absent on 3 Dec',
  data: { studentId: 'student-1', schoolId: 'school-1', date: '2026-12-03' },
  readAt: null,
  createdAt: '2026-12-03T04:00:00Z',
  ...over,
})
const items = [
  note({}),
  note({
    id: 'n2',
    kind: 'leave_decision',
    title: 'Leave approved',
    body: 'Leave for Aarav was approved',
    readAt: '2026-12-02T10:00:00Z',
    data: {},
  }),
]

const announcement = note({
  id: 'n3',
  kind: 'announcement',
  title: 'Picnic on Friday',
  body: 'Class 9-B goes to the zoo',
  data: { announcementId: 'a1', schoolId: 'school-1', emergency: false, for: 'For Aarav (9-B)' },
})
const emergency = note({
  id: 'n4',
  kind: 'announcement',
  title: 'School closed today',
  body: 'Heavy rain',
  data: { announcementId: 'a2', schoolId: 'school-1', emergency: true, for: 'For Aarav (9-B) and Diya (6-A)' },
  readAt: '2026-12-03T05:00:00Z',
})
const detail: AnnouncementDetail = {
  announcementId: 'a2',
  title: 'School closed today',
  body: 'Heavy rain: the school is closed today. Stay safe.',
  emergency: true,
  organisationId: 'org-1',
  schoolId: 'school-1',
  audienceLabel: 'Whole school',
  for: 'For Aarav (9-B) and Diya (6-A)',
  author: 'Principal Sharma',
  sentAt: '2026-12-03T05:00:00Z',
  notificationId: 'n4',
  readAt: null,
}

// GET answers the list (or one announcement); POST .../read answers 204
const server = (list: AppNotification[] = items) =>
  jest.fn(async (url: string, init?: RequestInit) =>
    init?.method === 'POST'
      ? { ok: true, status: 204, json: async () => undefined }
      : { ok: true, status: 200, json: async () => (url.includes('/me/announcements/') ? detail : { items: list }) },
  ) as unknown as typeof fetch

function renderScreen(node = <NotificationsScreen />) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>)
}

describe('NotificationsScreen', () => {
  beforeEach(() => {
    globalThis.fetch = server()
    jest.clearAllMocks()
  })

  it('lists absence alerts and leave decisions with the unread ones marked new', async () => {
    await renderScreen()
    expect(await screen.findByText('Aarav (9-B) was marked absent on 3 Dec', { exact: false })).toBeTruthy()
    expect(screen.getByText('Leave approved')).toBeTruthy()
    expect(screen.getAllByText('New')).toHaveLength(1)
    expect(globalThis.fetch).toHaveBeenCalledWith(`${API}/me/notifications`, expect.anything())
  })

  it('tapping an absence marks it read and opens that child on Home', async () => {
    await renderScreen()
    await fireEvent.press(await screen.findByTestId('notification-n1'))

    await waitFor(() =>
      expect(globalThis.fetch).toHaveBeenCalledWith(
        `${API}/me/notifications/n1/read`,
        expect.objectContaining({ method: 'POST' }),
      ),
    )
    expect(screen.queryByText('New')).toBeNull()
    expect(mockSelectChild).toHaveBeenCalledWith('student-1')
    expect(router.navigate).toHaveBeenCalledWith('/')
  })

  it('does not mark an already read notification again', async () => {
    await renderScreen()
    await fireEvent.press(await screen.findByTestId('notification-n2'))
    const posts = (globalThis.fetch as jest.Mock).mock.calls.filter(([, init]) => init?.method === 'POST')
    expect(posts).toHaveLength(0)
    expect(router.navigate).not.toHaveBeenCalled()
  })

  it('shows an announcement with its own icon and opens its full text', async () => {
    globalThis.fetch = server([announcement, ...items])
    await renderScreen()
    expect(await screen.findByText('Picnic on Friday')).toBeTruthy()
    expect(screen.getByText('For Aarav (9-B) · Class 9-B goes to the zoo', { exact: false })).toBeTruthy()
    expect(screen.getByTestId('notification-n3-icon').props.children).toBe('volume-2')
    expect(screen.getByTestId('notification-n1-icon').props.children).toBe('user-x')
    await fireEvent.press(screen.getByTestId('notification-n3'))

    await waitFor(() =>
      expect(globalThis.fetch).toHaveBeenCalledWith(
        `${API}/me/notifications/n3/read`,
        expect.objectContaining({ method: 'POST' }),
      ),
    )
    expect(router.push).toHaveBeenCalledWith({ pathname: '/announcement/[id]', params: { id: 'a1' } })
    expect(router.navigate).not.toHaveBeenCalled()
  })

  it('opens the child’s Results from an exam results notice', async () => {
    const results = note({
      id: 'n5',
      kind: 'exam_results',
      title: 'Half-Yearly results for Aarav are out',
      body: '',
      data: { studentId: 'student-1', schoolId: 'school-1', examId: 'e1', version: 1 },
    })
    globalThis.fetch = server([results])
    await renderScreen()
    await fireEvent.press(await screen.findByTestId('notification-n5'))
    expect(screen.getByTestId('notification-n5-icon').props.children).toBe('award')
    expect(router.push).toHaveBeenCalledWith({ pathname: '/results/[studentId]', params: { studentId: 'student-1' } })
  })

  it('opens the child’s report card from a report card notice', async () => {
    const card = note({
      id: 'n6',
      kind: 'report_card',
      title: 'Aarav’s report card is ready',
      body: '',
      data: { studentId: 'student-1', schoolId: 'school-1', cardId: 'card-1' },
    })
    globalThis.fetch = server([card])
    await renderScreen()
    await fireEvent.press(await screen.findByTestId('notification-n6'))
    expect(screen.getByTestId('notification-n6-icon').props.children).toBe('file-text')
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/report-card/[studentId]',
      params: { studentId: 'student-1', cardId: 'card-1' },
    })
  })

  it('opens Consent from a paper consent notice and the requests from a correction decision', async () => {
    const data = { studentId: 'student-1', schoolId: 'school-1' }
    globalThis.fetch = server([
      note({ id: 'p1', kind: 'consent_recorded', title: 'Consent recorded on paper', body: '', data }),
      note({ id: 'p2', kind: 'profile_correction', title: 'Correction approved', body: '', data }),
    ])
    await renderScreen()
    await fireEvent.press(await screen.findByTestId('notification-p1'))
    expect(screen.getByTestId('notification-p1-icon').props.children).toBe('shield')
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/child/[studentId]/consent',
      params: { studentId: 'student-1' },
    })
    await fireEvent.press(screen.getByTestId('notification-p2'))
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/child/[studentId]/correction',
      params: { studentId: 'student-1' },
    })
  })

  it('shows calendar notices per change and opens the Calendar for a child of that school', async () => {
    const event = (id: string, change: 'new' | 'changed' | 'cancelled') =>
      note({
        id,
        kind: 'calendar_event',
        title: 'PTM',
        body: 'PTM (9-B) on 5 Dec at 10:00',
        data: { schoolId: 'school-1', eventId: 'ev-1', startsOn: '2026-12-05', change },
      })
    globalThis.fetch = server([event('c1', 'new'), event('c2', 'changed'), event('c3', 'cancelled')])
    await renderScreen()
    await screen.findByTestId('notification-c1')
    expect(['c1', 'c2', 'c3'].map(id => screen.getByTestId(`notification-${id}-icon`).props.children)).toEqual([
      'calendar',
      'clock',
      'x-circle',
    ])
    expect(screen.getByText('New event')).toBeTruthy()
    expect(screen.getByText('Changed')).toBeTruthy()
    expect(screen.getByText('Cancelled')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('notification-c2'))
    expect(mockSelectChild).toHaveBeenCalledWith('student-1')
    expect(router.navigate).toHaveBeenCalledWith('/calendar')
  })

  it('highlights an emergency announcement', async () => {
    globalThis.fetch = server([emergency])
    await renderScreen()
    expect(await screen.findByText('Emergency')).toBeTruthy()
    expect(screen.queryByText('New')).toBeNull()
  })
})

describe('AnnouncementScreen', () => {
  beforeEach(() => {
    globalThis.fetch = server()
  })

  it('shows the full text, school, who it is for, the emergency banner and marks it read', async () => {
    await renderScreen(<AnnouncementScreen id="a2" />)
    expect(await screen.findByText('Heavy rain: the school is closed today. Stay safe.')).toBeTruthy()
    expect(screen.getByText('School closed today')).toBeTruthy()
    expect(screen.getByTestId('announcement-meta').props.children).toMatch(
      /^Greenfield Public School · Principal Sharma · /,
    )
    expect(screen.getByText('For Aarav (9-B) and Diya (6-A)')).toBeTruthy()
    expect(screen.getByTestId('announcement-emergency')).toBeTruthy()
    expect(globalThis.fetch).toHaveBeenCalledWith(`${API}/me/announcements/a2`, expect.anything())
    await waitFor(() =>
      expect(globalThis.fetch).toHaveBeenCalledWith(
        `${API}/me/notifications/n4/read`,
        expect.objectContaining({ method: 'POST' }),
      ),
    )
  })
})
