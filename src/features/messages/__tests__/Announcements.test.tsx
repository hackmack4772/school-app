import '@/shared/i18n'
import type { ReactElement } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { router } from 'expo-router'
import { outbox } from '@/shared/offline'
import type { Audience, SentAnnouncement } from '../api'
import { AnnouncementsScreen } from '../screens/AnnouncementsScreen'
import { NewAnnouncementScreen } from '../screens/NewAnnouncementScreen'

jest.mock('expo-crypto', () => ({ randomUUID: () => 'draft-1' })) // the native module gives no ids in jest
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() } }))
jest.mock('@/shared/auth/session', () => ({ currentPersonId: () => 'teacher-1', onSignOut: () => {} }))
jest.mock('@/shared/auth', () => ({ useAuth: () => ({ personId: 'teacher-1' }) }))
jest.mock('@/shared/permissions', () => ({ useCurrentContext: () => ({ current: { schoolId: 'school-1' } }) }))

const API = 'http://localhost:3000/api/v1/schools/school-1/announcements'
const sent = (over: Partial<SentAnnouncement>): SentAnnouncement => ({
  announcementId: 'a1',
  title: 'Picnic on Friday',
  audience: { kind: 'section', id: 'sec-9b', label: '9-B' },
  authorPersonId: 'teacher-1',
  authorName: 'Meera Rao',
  status: 'sent',
  emergency: false,
  sentAt: '2026-12-02T05:00:00Z',
  createdAt: '2026-12-02T05:00:00Z',
  recipients: 52,
  readCount: 34,
  canDecide: false,
  canWithdraw: true,
  ...over,
})
// The server offers only the teacher's own section and group
const audiences: Audience[] = [
  { kind: 'section', id: 'sec-9b', label: '9-B', recipients: 52 },
  { kind: 'group', id: 'grp-math', label: 'Maths 9', recipients: 30 },
]

const offline = () => jest.fn(() => Promise.reject(new TypeError('Network request failed')))
const answering = (body: unknown) =>
  jest.fn(async () => ({ ok: true, status: 200, json: async () => body })) as unknown as typeof fetch

function renderScreen(node: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>)
}

describe('AnnouncementsScreen (teacher)', () => {
  beforeEach(async () => {
    await outbox.clearOwner('teacher-1')
    jest.clearAllMocks()
  })

  it('lists the announcements the teacher sent with status and read count', async () => {
    globalThis.fetch = answering({
      items: [
        sent({}),
        sent({ announcementId: 'a2', title: 'Exam timetable', status: 'pending_approval', sentAt: null }),
      ],
    })
    await renderScreen(<AnnouncementsScreen />)
    expect(await screen.findByText('Picnic on Friday')).toBeTruthy()
    expect(screen.getByText(/^9-B · .* · Read by 34 of 52$/)).toBeTruthy() // audience.label first
    expect(screen.getByText('Sent')).toBeTruthy()
    expect(screen.getByText('Waiting for approval')).toBeTruthy()
    expect(globalThis.fetch).toHaveBeenCalledWith(`${API}?mine=true`, expect.anything())

    await fireEvent.press(screen.getByTestId('announcement-new'))
    expect(router.push).toHaveBeenCalledWith('/announcements/new')
  })
})

describe('NewAnnouncementScreen', () => {
  beforeEach(async () => {
    await outbox.clearOwner('teacher-1')
    jest.clearAllMocks()
  })

  it('offers only the audiences the server returns and has a placeholder on every field', async () => {
    globalThis.fetch = answering({ items: audiences, canSendEmergency: false })
    await renderScreen(<NewAnnouncementScreen />)
    expect(await screen.findByTestId('audience-section:sec-9b')).toBeTruthy()
    expect(screen.getByTestId('audience-group:grp-math')).toBeTruthy()
    expect(screen.queryByTestId(/audience-school/)).toBeNull()
    expect(screen.getAllByRole('radio')).toHaveLength(2)
    expect(globalThis.fetch).toHaveBeenCalledWith(`${API}/audiences`, expect.anything())
    expect(screen.getByText('Choose your section or group')).toBeTruthy()
    for (const id of ['announcement-title', 'announcement-body'])
      expect(screen.getByTestId(id).props.placeholder).toBeTruthy()
  })

  it('queues the announcement in the outbox with an idempotency key and the contract body', async () => {
    globalThis.fetch = answering({ items: audiences, canSendEmergency: false })
    await renderScreen(<NewAnnouncementScreen />)
    globalThis.fetch = offline()
    await fireEvent.press(await screen.findByTestId('audience-section:sec-9b'))
    await fireEvent.changeText(screen.getByTestId('announcement-title'), ' Picnic on Friday ')
    await fireEvent.changeText(screen.getByTestId('announcement-body'), 'Bring a packed lunch.')
    await fireEvent.press(screen.getByTestId('announcement-send'))

    await waitFor(() => expect(outbox.getState().pending).toHaveLength(1))
    const [item] = outbox.getState().pending
    expect(item!.method).toBe('POST')
    expect(item!.path).toBe('/schools/school-1/announcements')
    expect(item!.body).toEqual({
      audience: { kind: 'section', id: 'sec-9b' },
      title: 'Picnic on Friday',
      body: 'Bring a packed lunch.',
    })
    expect(item!.dedupeKey).toBe('announcement:school-1:draft-1')
    expect(item!.idempotencyKey).toBeTruthy()
    expect(item!.ownerId).toBe('teacher-1')
    expect(router.back).toHaveBeenCalled()
  })

  it('asks for the audience, title and message before queueing', async () => {
    globalThis.fetch = answering({ items: audiences, canSendEmergency: false })
    await renderScreen(<NewAnnouncementScreen />)
    await fireEvent.press(await screen.findByTestId('announcement-send'))

    expect(screen.getByText('Choose who receives it')).toBeTruthy()
    expect(screen.getByText('Enter a title')).toBeTruthy()
    expect(screen.getByText('Enter the message')).toBeTruthy()
    expect(outbox.getState().pending).toHaveLength(0)
  })
})
