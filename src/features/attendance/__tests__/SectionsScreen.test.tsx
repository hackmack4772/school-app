import '@/shared/i18n'
import { render, screen } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { P, PermissionsProvider, RequirePermission } from '@/shared/permissions'
import { SectionsScreen } from '../screens/SectionsScreen'

jest.mock('@/shared/auth/session', () => ({ currentPersonId: () => 'p1', onSignOut: () => {} }))
jest.mock('@/shared/auth', () => ({ useAuth: () => ({ status: 'signedIn', personId: 'p1' }) }))

const BASE = 'http://localhost:3000/api/v1'
const meWith = (permissions: string[]) => ({
  personId: 'p1',
  platformPermissions: [],
  organisations: [
    {
      organisationId: 'o1',
      name: 'Greenfield',
      schools: [{ schoolId: 's1', name: 'Greenfield Public School', permissions }],
    },
  ],
})
const SECTIONS = {
  items: [{ sectionId: 'sec-1', name: '9-B', studentCount: 3, isClassTeacher: true }],
  nextCursor: null,
}

function serve(me: unknown) {
  globalThis.fetch = jest.fn(async (url: string) => {
    const body = url === `${BASE}/me` ? me : url.startsWith(`${BASE}/schools/s1/sections?`) ? SECTIONS : null
    return body ? { ok: true, status: 200, json: async () => body } : { ok: false, status: 404, json: async () => ({}) }
  }) as unknown as typeof fetch
}

async function renderRoute() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <PermissionsProvider>
        <RequirePermission permission={P.attendanceMark}>
          <SectionsScreen />
        </RequirePermission>
      </PermissionsProvider>
    </QueryClientProvider>,
  )
}

describe('SectionsScreen', () => {
  it("lists the teacher's sections from the API", async () => {
    serve(meWith([P.attendanceMark]))
    await renderRoute()
    expect(await screen.findByText('9-B')).toBeTruthy()
    expect(screen.getByText('3 students')).toBeTruthy()
    expect(globalThis.fetch).toHaveBeenCalledWith(`${BASE}/schools/s1/sections?mine=true&limit=100`, expect.anything())
  })

  it('makes no sections call for a user without the permission', async () => {
    serve(meWith([P.feesRead]))
    await renderRoute()
    expect(await screen.findByText('You do not have access to this screen.')).toBeTruthy()
    const urls = (globalThis.fetch as jest.Mock).mock.calls.map(([url]) => String(url))
    expect(urls).toEqual([`${BASE}/me`])
  })
})
