import '@/shared/i18n'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import type { ChildProfile, ConsentState, ConsentView, Correction } from '../api'
import { ChildProfileScreen } from '../screens/ChildProfileScreen'
import { ConsentScreen } from '../screens/ConsentScreen'
import { CorrectionScreen } from '../screens/CorrectionScreen'

let mockIds = 0
jest.mock('expo-crypto', () => ({ randomUUID: () => `uuid-${++mockIds}` })) // a new id each call, so reuse can be told
jest.mock('expo-router', () => ({ router: { navigate: jest.fn(), push: jest.fn() } }))
jest.mock('@/shared/auth', () => ({ useAuth: () => ({ personId: 'parent-1' }) }))
jest.mock('@/shared/auth/session', () => ({
  currentPersonId: () => 'parent-1',
  onSignOut: () => {},
  getAccessToken: async () => null,
}))

const API = 'http://localhost:3000/api/v1/me/children'
const problem = (status: number, code: string, detail?: unknown) => ({ problem: { status, code, detail } })
const offline = new TypeError('Network request failed')
type Handler = (method: string, path: string, body: Record<string, unknown>) => unknown

// Answers by method and path; an Error is a lost connection, problem() a problem+json refusal
const server = (handler: Handler) =>
  jest.fn(async (url: string, init?: RequestInit) => {
    const out = handler(init?.method ?? 'GET', url.replace(API, ''), init?.body ? JSON.parse(String(init.body)) : {})
    if (out instanceof Error) throw out
    const p = (out as { problem?: { status: number; code: string; detail?: unknown } }).problem
    if (p)
      return {
        ok: false,
        status: p.status,
        statusText: '',
        json: async () => ({ type: `https://errors.school.test/${p.code}`, detail: p.detail }),
      }
    return { ok: true, status: 200, json: async () => out }
  }) as unknown as typeof fetch
// The writes the screen sent: body and Idempotency-Key
const posts = () =>
  (globalThis.fetch as unknown as jest.Mock).mock.calls
    .filter(([, init]) => init?.method === 'POST')
    .map(([url, init]) => ({
      path: String(url).replace(API, ''),
      body: JSON.parse(init.body),
      key: init.headers['Idempotency-Key'] as string,
    }))

const profile = (over: Partial<ChildProfile> = {}): ChildProfile => ({
  studentId: 'student-1',
  displayName: 'Aarav Sharma',
  firstName: 'Aarav',
  lastName: 'Sharma',
  admissionNumber: 'GPS-2019-014',
  status: 'active',
  dateOfBirth: '2011-08-14',
  gender: 'male',
  photoUrl: null,
  motherTongue: 'Marathi',
  nationality: 'Indian',
  fatherName: 'Rakesh Sharma',
  motherName: 'Priya Sharma',
  healthAlert: 'Carries an inhaler',
  completeness: { done: 9, total: 11, missing: ['pen', 'birthCertificate'] },
  contact: {
    address: {
      line1: '12 Lane 4',
      line2: null,
      city: 'Pune',
      district: 'Pune',
      state: 'Maharashtra',
      pincode: '411057',
    },
    emergencyContacts: [{ position: 1, name: 'Sunita Kale', relationship: 'aunt', phone: '+919812345678' }],
  },
  identifiers: {
    apaar: { status: 'generated', last4: '9012' },
    pen: '12345678901', // even a full value from the server is cut to its last four
    boardRegistration: null,
    boardRoll: null,
    aadhaar: { last4: '4321', sighted: true },
  },
  health: { bloodGroup: 'B+', allergies: ['peanuts'], conditions: ['asthma'], notes: 'Inhaler in bag' },
  documents: [{ documentId: 'd1', type: 'birth_certificate', label: null, verifiedAt: '2026-12-01T05:00:00Z' }],
  ...over,
})

const record = (state: 'given' | 'refused' | 'withdrawn', recordId: string) => ({
  recordId,
  state,
  method: 'app' as const,
  guardian: { guardianId: 'g1', displayName: 'Priya Sharma', relationship: 'mother' },
  noticeVersion: 1,
  language: 'en',
  recordedAt: '2026-12-04T05:30:00Z',
})
const consents = (state: ConsentState = 'none', canAnswer = true): ConsentView => ({
  studentId: 'student-1',
  canAnswer,
  purposes: [
    {
      purpose: 'photo_publication',
      state,
      current: state === 'none' ? null : record(state, 'r1'),
      history: state === 'none' ? [] : [record(state, 'r1')],
    },
  ],
  notices: [
    {
      purpose: 'photo_publication',
      version: 1,
      text: { en: 'The school may show photos of your child.', hi: 'हिंदी सूचना', ur: 'اردو نوٹس' },
    },
  ],
})

const correction = (over: Partial<Correction> = {}): Correction => ({
  requestId: 'c1',
  studentId: 'student-1',
  changes: { dateOfBirth: { from: '2011-08-14', to: '2011-08-15' } },
  note: 'Check the birth certificate',
  status: 'pending',
  createdAt: '2026-12-03T04:00:00Z',
  decidedAt: null,
  decisionNote: null,
  ...over,
})

// The confirm sheet reads the safe area
const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }

function renderWith(node: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <QueryClientProvider client={client}>{node}</QueryClientProvider>
    </SafeAreaProvider>,
  )
}

describe('ChildProfileScreen', () => {
  it('shows what the parent may read, with every identifier cut to its last four', async () => {
    globalThis.fetch = server(() => profile())
    await renderWith(<ChildProfileScreen studentId="student-1" />)

    expect(await screen.findByText('Aarav Sharma')).toBeTruthy()
    expect(globalThis.fetch).toHaveBeenCalledWith(`${API}/student-1/profile`, expect.anything())
    expect(screen.getByText('Admission no. GPS-2019-014')).toBeTruthy()
    expect(screen.getByTestId('profile-completeness').props.children).toBe('9 of 11 details complete')
    expect(screen.getByText('Health alert: Carries an inhaler')).toBeTruthy()
    expect(screen.getByText('12 Lane 4, Pune, Pune, Maharashtra, 411057')).toBeTruthy()
    expect(screen.getByText('Sunita Kale · aunt · +919812345678')).toBeTruthy()
    expect(screen.getByText('B+')).toBeTruthy()

    expect(screen.getByTestId('profile-id-pen').props.children).toBe('•••• 8901')
    expect(screen.getByTestId('profile-id-apaar').props.children).toBe('Generated · •••• 9012')
    expect(screen.getByTestId('profile-id-aadhaar').props.children).toBe('•••• 4321 · Card seen by the school')
    expect(screen.getByTestId('profile-id-boardRoll').props.children).toBe('Not recorded')
    expect(screen.queryByText(/12345678901/)).toBeNull()

    expect(screen.getByText('Still needed: PEN')).toBeTruthy()
    expect(screen.getByText('Still needed: birth certificate')).toBeTruthy()
    expect(screen.getByText('Birth certificate')).toBeTruthy()
    expect(screen.getByText('Verified')).toBeTruthy()
  })

  it('offers a retry when the profile cannot be loaded', async () => {
    globalThis.fetch = server(() => offline)
    await renderWith(<ChildProfileScreen studentId="student-1" />)
    expect(
      await screen.findByText('No connection to the school server. Check your internet and try again.'),
    ).toBeTruthy()
    expect(screen.getByText('Try again')).toBeTruthy()
  })
})

describe('ConsentScreen', () => {
  it('gives consent after a confirm, then withdraws it, each with an Idempotency-Key', async () => {
    let state: ConsentState = 'none'
    globalThis.fetch = server((method, _path, body) => {
      if (method === 'POST') state = body.state as ConsentState
      return consents(state)
    })
    await renderWith(<ConsentScreen studentId="student-1" />)

    expect((await screen.findByTestId('consent-state-photo_publication')).props.children).toBeTruthy()
    expect(screen.getByText('No answer')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('consent-notice-photo_publication'))
    expect(screen.getByText('The school may show photos of your child.')).toBeTruthy()
    expect(screen.getByText('Notice version 1')).toBeTruthy()

    await fireEvent.press(screen.getByTestId('consent-give-photo_publication'))
    expect(posts()).toHaveLength(0) // nothing is sent before the confirm
    await fireEvent.press(screen.getByText('Yes, I agree'))
    expect(await screen.findByTestId('consent-withdraw-photo_publication')).toBeTruthy()
    expect(screen.getAllByText('Consent given').length).toBeGreaterThan(0)

    await fireEvent.press(screen.getByTestId('consent-withdraw-photo_publication'))
    await fireEvent.press(screen.getByText('Yes, withdraw'))
    await waitFor(() => expect(posts()).toHaveLength(2))
    const [give, withdraw] = posts()
    expect(give!.path).toBe('/student-1/consents')
    expect(give!.body).toEqual({ purpose: 'photo_publication', state: 'given', noticeVersion: 1, language: 'en' })
    expect(withdraw!.body).toEqual({
      purpose: 'photo_publication',
      state: 'withdrawn',
      noticeVersion: 1,
      language: 'en',
    })
    expect(give!.key).toBeTruthy()
    expect(withdraw!.key).not.toBe(give!.key)
    expect(await screen.findByTestId('consent-give-photo_publication')).toBeTruthy()
  })

  it('keeps a failed answer on screen and retries it with the same Idempotency-Key', async () => {
    let online = false
    globalThis.fetch = server(method => (method === 'GET' ? consents() : online ? consents('refused') : offline))
    await renderWith(<ConsentScreen studentId="student-1" />)

    await fireEvent.press(await screen.findByTestId('consent-refuse-photo_publication'))
    await fireEvent.press(screen.getByText('Yes, I do not agree'))
    expect(await screen.findByTestId('consent-error-photo_publication')).toBeTruthy()

    online = true
    await fireEvent.press(screen.getByTestId('consent-retry-photo_publication'))
    expect(await screen.findByText('Refused')).toBeTruthy()
    expect(posts()).toHaveLength(2)
    expect(posts()[1]!.key).toBe(posts()[0]!.key)
    expect(screen.queryByTestId('consent-error-photo_publication')).toBeNull()
  })

  it('is read-only for a guardian who may not give consent', async () => {
    globalThis.fetch = server(() => consents('given', false))
    await renderWith(<ConsentScreen studentId="student-1" />)

    expect(await screen.findByTestId('consent-read-only')).toBeTruthy()
    expect(screen.queryByTestId('consent-withdraw-photo_publication')).toBeNull()
    expect(screen.queryByTestId('consent-give-photo_publication')).toBeNull()
    await fireEvent.press(screen.getByTestId('consent-history-photo_publication'))
    expect(screen.getByTestId('consent-record-r1')).toBeTruthy()
  })
})

describe('CorrectionScreen', () => {
  const routes =
    (items: Correction[], post: () => unknown = () => correction()): Handler =>
    (method, path) =>
      method === 'POST' ? post() : path.endsWith('/profile') ? profile() : { items }

  it('starts from the current values, with a placeholder on every field', async () => {
    globalThis.fetch = server(routes([]))
    await renderWith(<CorrectionScreen studentId="student-1" />)

    expect((await screen.findByTestId('correction-firstName')).props.value).toBe('Aarav')
    expect(screen.getByTestId('correction-dateOfBirth').props.value).toBe('2011-08-14')
    expect(screen.getByTestId('correction-address.pincode').props.value).toBe('411057')
    for (const id of ['firstName', 'nameLocal', 'dateOfBirth', 'address.line1', 'address.pincode', 'note'])
      expect(screen.getByTestId(`correction-${id}`).props.placeholder).toBeTruthy()
    expect(screen.getByText('No requests yet.')).toBeTruthy()
  })

  it('checks the form before sending', async () => {
    globalThis.fetch = server(routes([]))
    await renderWith(<CorrectionScreen studentId="student-1" />)

    await fireEvent.press(await screen.findByTestId('correction-submit'))
    expect(screen.getByText('Change a detail or write a note first')).toBeTruthy()

    await fireEvent.changeText(screen.getByTestId('correction-dateOfBirth'), '14/08/2011')
    await fireEvent.changeText(screen.getByTestId('correction-address.pincode'), '011057')
    await fireEvent.changeText(screen.getByTestId('correction-firstName'), ' ')
    await fireEvent.press(screen.getByTestId('correction-submit'))
    expect(screen.getByText('Enter a past date as YYYY-MM-DD')).toBeTruthy()
    expect(screen.getByText('Enter a 6-digit PIN code')).toBeTruthy()
    expect(screen.getByText('Enter the correct value, or explain in the note')).toBeTruthy()
    expect(posts()).toHaveLength(0)
  })

  it('sends only what changed plus the note, then waits for the school', async () => {
    globalThis.fetch = server(routes([]))
    await renderWith(<CorrectionScreen studentId="student-3" />)

    await fireEvent.changeText(await screen.findByTestId('correction-dateOfBirth'), '2011-08-15')
    await fireEvent.press(screen.getByTestId('correction-bloodGroup-O+'))
    await fireEvent.changeText(screen.getByTestId('correction-address.line2'), 'Near the park')
    await fireEvent.changeText(screen.getByTestId('correction-note'), ' Check the birth certificate ')
    await fireEvent.press(screen.getByTestId('correction-submit'))

    expect(await screen.findByTestId('correction-sent')).toBeTruthy()
    const [sent] = posts()
    expect(sent!.path).toBe('/student-3/corrections')
    expect(sent!.body).toEqual({
      changes: {
        dateOfBirth: '2011-08-15',
        bloodGroup: 'O+',
        address: {
          line1: '12 Lane 4',
          line2: 'Near the park',
          city: 'Pune',
          district: 'Pune',
          state: 'Maharashtra',
          pincode: '411057',
        },
      },
      note: 'Check the birth certificate',
    })
    expect(sent!.key).toBeTruthy()
    // The new request is open: the form goes and the request shows as waiting
    expect(screen.getByTestId('correction-waiting')).toBeTruthy()
    expect(screen.queryByTestId('correction-form')).toBeNull()
    expect(screen.getByTestId('correction-status-c1')).toBeTruthy()
  })

  it('blocks a second request while one is open and shows the past ones with the school’s note', async () => {
    const rejected = correction({
      requestId: 'c0',
      status: 'rejected',
      changes: { motherTongue: { from: 'Marathi', to: 'Hindi' } },
      decisionNote: 'The admission form says Marathi',
    })
    globalThis.fetch = server(routes([correction(), rejected]))
    await renderWith(<CorrectionScreen studentId="student-1" />)

    expect(await screen.findByTestId('correction-waiting')).toBeTruthy()
    expect(screen.queryByTestId('correction-form')).toBeNull()
    expect(screen.queryByTestId('correction-submit')).toBeNull()
    expect(screen.getByText('Not accepted')).toBeTruthy()
    expect(screen.getByText('Mother tongue: Marathi → Hindi')).toBeTruthy()
    expect(screen.getByText('School’s note: The admission form says Marathi')).toBeTruthy()
  })

  it('keeps what was typed when the connection is lost and retries with the same Idempotency-Key', async () => {
    let online = false
    globalThis.fetch = server(routes([], () => (online ? correction() : offline)))
    const first = await renderWith(<CorrectionScreen studentId="student-2" />)

    await fireEvent.changeText(await screen.findByTestId('correction-note'), 'Surname is spelt Sharmaa')
    await fireEvent.press(screen.getByTestId('correction-submit'))
    expect(await screen.findByTestId('correction-error')).toBeTruthy()
    expect(screen.getByTestId('correction-note').props.value).toBe('Surname is spelt Sharmaa')

    // Leaving the screen and coming back keeps the draft too
    await first.unmount()
    await renderWith(<CorrectionScreen studentId="student-2" />)
    expect((await screen.findByTestId('correction-note')).props.value).toBe('Surname is spelt Sharmaa')

    await fireEvent.press(screen.getByTestId('correction-submit'))
    expect(await screen.findByTestId('correction-error')).toBeTruthy()
    online = true
    await fireEvent.press(screen.getByTestId('correction-submit'))
    expect(await screen.findByTestId('correction-sent')).toBeTruthy()
    const sent = posts()
    expect(sent[sent.length - 1]!.key).toBe(sent[sent.length - 2]!.key)
  })

  it('says so when the school already holds an open request', async () => {
    globalThis.fetch = server(routes([], () => problem(409, 'correction-pending', { requestId: 'c9' })))
    await renderWith(<CorrectionScreen studentId="student-4" />)

    await fireEvent.changeText(await screen.findByTestId('correction-note'), 'Please check the address')
    await fireEvent.press(screen.getByTestId('correction-submit'))
    expect(await screen.findByText(/You already have a request waiting for the school/)).toBeTruthy()
  })
})
