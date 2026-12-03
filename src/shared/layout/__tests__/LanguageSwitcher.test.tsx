import i18n from '@/shared/i18n'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { toast } from '@/shared/ui'
import { AccountLanguage, LanguageSwitcher } from '../LanguageSwitcher'

jest.mock('expo-crypto', () => ({ randomUUID: () => 'uuid-1' })) // the native module gives no ids in jest
jest.mock('@/shared/auth/session', () => ({ onSignOut: () => {} }))
let mockStatus = 'signedIn'
jest.mock('@/shared/auth', () => ({ useAuth: () => ({ status: mockStatus }) }))

const API = 'http://localhost:3000/api/v1'
const me = (effectiveLocale: string) => ({
  personId: 'p1',
  platformPermissions: [],
  organisations: [],
  preferredLocale: null,
  effectiveLocale,
})
type Reply = { status?: number; body?: unknown } | 'offline'
// Answers by "METHOD url"; anything else is a 404
const server = (routes: Record<string, Reply>) =>
  jest.fn(async (url: string, init?: { method?: string }) => {
    const r = routes[`${init?.method ?? 'GET'} ${url}`] ?? { status: 404, body: {} }
    if (r === 'offline') throw new Error('Network request failed')
    const code = r.status ?? 200
    return { ok: code < 400, status: code, statusText: '', json: async () => r.body ?? {} }
  }) as unknown as typeof fetch

function renderWith(node: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <QueryClientProvider client={client}>{node}</QueryClientProvider>
    </SafeAreaProvider>,
  )
}
const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }

const showToast = jest.spyOn(toast, 'show')
beforeEach(async () => {
  mockStatus = 'signedIn'
  showToast.mockClear()
  await AsyncStorage.clear()
  await i18n.changeLanguage('en')
})

describe('LanguageSwitcher', () => {
  it('saves the choice to the account with an Idempotency-Key', async () => {
    const fetchMock = server({
      [`PUT ${API}/me/preferences`]: { body: me('hi') },
      [`GET ${API}/me`]: { body: me('hi') },
    })
    globalThis.fetch = fetchMock
    await renderWith(<LanguageSwitcher />)
    await fireEvent.press(screen.getByTestId('language-hi'))
    await waitFor(() => expect(showToast).toHaveBeenCalledWith('आपके खाते में सहेजा गया', 'success'))
    const put = (fetchMock as jest.Mock).mock.calls.find(c => c[1]?.method === 'PUT')
    expect(JSON.parse(put[1].body)).toEqual({ preferredLocale: 'hi' })
    expect(put[1].headers['Idempotency-Key']).toBe('uuid-1')
    expect(i18n.language).toBe('hi')
    expect(await AsyncStorage.getItem('settings.language')).toBe('hi')
  })

  it('reverts and explains when the server refuses', async () => {
    globalThis.fetch = server({ [`PUT ${API}/me/preferences`]: { status: 500, body: { status: 500, title: 'x' } } })
    await renderWith(<LanguageSwitcher />)
    await fireEvent.press(screen.getByTestId('language-hi'))
    await waitFor(() => expect(showToast).toHaveBeenCalledWith(i18n.t('errors:server'), 'danger'))
    expect(i18n.language).toBe('en')
    expect(await AsyncStorage.getItem('settings.language')).toBeNull()
  })

  it('reverts with the no-connection message when offline', async () => {
    globalThis.fetch = server({ [`PUT ${API}/me/preferences`]: 'offline' })
    await renderWith(<LanguageSwitcher />)
    await fireEvent.press(screen.getByTestId('language-hi'))
    await waitFor(() => expect(showToast).toHaveBeenCalledWith(i18n.t('errors:network'), 'danger'))
    expect(i18n.language).toBe('en')
  })

  it('only stores the choice on the phone when signed out', async () => {
    mockStatus = 'signedOut'
    const fetchMock = server({})
    globalThis.fetch = fetchMock
    await renderWith(<LanguageSwitcher />)
    await fireEvent.press(screen.getByTestId('language-hi'))
    await waitFor(() => expect(i18n.language).toBe('hi'))
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('AccountLanguage', () => {
  it('switches to the effective language from /me', async () => {
    globalThis.fetch = server({ [`GET ${API}/me`]: { body: me('hi') } })
    await renderWith(<AccountLanguage />)
    await waitFor(() => expect(i18n.language).toBe('hi'))
  })

  it('ignores a language the app does not ship', async () => {
    globalThis.fetch = server({ [`GET ${API}/me`]: { body: me('fr') } })
    await renderWith(<AccountLanguage />)
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled())
    expect(i18n.language).toBe('en')
  })
})
