import '@/shared/i18n'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { ContextSwitcher } from '@/shared/layout/ContextSwitcher'
import { P } from '../keys'
import { PermissionsProvider } from '../PermissionsProvider'

jest.mock('@/shared/auth/session', () => ({ currentPersonId: () => 'p1', onSignOut: () => {} }))
jest.mock('@/shared/auth', () => ({ useAuth: () => ({ status: 'signedIn', personId: 'p1' }) }))

const school = (schoolId: string, name: string, permissions: string[]) => ({ schoolId, name, permissions })
const me = (schools: ReturnType<typeof school>[]) => ({
  personId: 'p1',
  platformPermissions: [],
  organisations: [{ organisationId: 'o1', name: 'Greenfield Trust', schools }],
})
const CHILDREN = {
  items: [
    {
      organisationId: 'o1',
      schoolId: 's1',
      schoolName: 'Greenfield Public School, Pune',
      studentId: 'c1',
      displayName: 'Aarav Sharma',
      sectionName: '9-B',
    },
    {
      organisationId: 'o1',
      schoolId: 's2',
      schoolName: 'Greenfield Junior School',
      studentId: 'c2',
      displayName: 'Anaya Sharma',
      sectionName: '3-A',
    },
  ],
}

// Answers by path; records every URL asked for
function serve(routes: Record<string, unknown>) {
  globalThis.fetch = jest.fn(async (url: string) => {
    const body = routes[url.replace('http://localhost:3000/api/v1', '')]
    return body ? { ok: true, status: 200, json: async () => body } : { ok: false, status: 404, json: async () => ({}) }
  }) as unknown as typeof fetch
}
const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }
const calledPaths = () =>
  (globalThis.fetch as jest.Mock).mock.calls.map(([url]) => String(url).replace('http://localhost:3000/api/v1', ''))

async function renderSwitcher() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <QueryClientProvider client={client}>
        <PermissionsProvider>
          <ContextSwitcher />
        </PermissionsProvider>
      </QueryClientProvider>
    </SafeAreaProvider>,
  )
}

describe('children from /me/children', () => {
  it('drive the child switcher, with the school when they are in more than one', async () => {
    const guardian = [P.childRead, P.feesRead]
    serve({
      '/me': me([
        school('s1', 'Greenfield Public School, Pune', guardian),
        school('s2', 'Greenfield Junior School', guardian),
      ]),
      '/me/children': CHILDREN,
    })
    await renderSwitcher()

    expect(await screen.findByText('Child: Aarav Sharma · 9-B')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('context-switcher'))
    expect(screen.getByText('Anaya Sharma · 3-A')).toBeTruthy()
    expect(screen.getByText('Greenfield Junior School')).toBeTruthy()

    await fireEvent.press(screen.getByTestId('child-c2'))
    expect(await screen.findByText('Child: Anaya Sharma · 3-A')).toBeTruthy()
  })

  it('are never asked for by a teacher without child access', async () => {
    serve({ '/me': me([school('s1', 'Greenfield Public School, Pune', [P.attendanceMark])]) })
    await renderSwitcher()
    await waitFor(() => expect(calledPaths()).toContain('/me'))
    await new Promise(r => setTimeout(r, 50))
    expect(calledPaths()).toEqual(['/me'])
  })
})
