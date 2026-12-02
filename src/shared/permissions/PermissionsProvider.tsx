// Loads /me, keeps the selected school (and child for parents) and answers "may I see this?" for the UI.
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { apiRequest, NetworkError } from '@/shared/api'
import { useAuth } from '@/shared/auth'
import { onSignOut } from '@/shared/auth/session'
import { fetchMyChildren, type Child } from './children'
import { P } from './keys'
import { contextsOf, MeSchema, type AppContext } from './me'
import { roleOf, type Role } from './tabs'

const ME_CACHE_KEY = 'me.v2' // v2: schools carry their name
onSignOut(() => AsyncStorage.removeItem(ME_CACHE_KEY))

// Last good /me is kept on the phone so the app (and offline attendance) works without network
async function fetchMe() {
  try {
    const me = await apiRequest('/me', { schema: MeSchema })
    await AsyncStorage.setItem(ME_CACHE_KEY, JSON.stringify(me))
    return me
  } catch (e) {
    const cached = e instanceof NetworkError ? await AsyncStorage.getItem(ME_CACHE_KEY) : null
    if (cached) return MeSchema.parse(JSON.parse(cached))
    throw e
  }
}

export function useMe() {
  const { status } = useAuth()
  return useQuery({ queryKey: ['me'], queryFn: fetchMe, enabled: status === 'signedIn', staleTime: 5 * 60_000 })
}

type CurrentContextValue = {
  contexts: AppContext[]
  current: AppContext | null
  role: Role | null
  select: (index: number) => void
  children: Child[] // parents only, across all their schools
  child: Child | null
  selectChild: (studentId: string) => void
}

const CurrentContext = createContext<CurrentContextValue>({
  contexts: [],
  current: null,
  role: null,
  select: () => {},
  children: [],
  child: null,
  selectChild: () => {},
})

export function PermissionsProvider({ children: node }: { children: ReactNode }) {
  const { data } = useMe()
  const [index, setIndex] = useState(0)
  const [childId, setChildId] = useState<string | null>(null)
  const contexts = useMemo(() => (data ? contextsOf(data) : []), [data])
  const current = contexts[index] ?? contexts[0] ?? null
  const role = current ? roleOf(current.permissions) : null

  // Only people with child access anywhere ask for children (no call for teachers)
  const canReadChildren = contexts.some(c => c.permissions.includes(P.childRead))
  const kids = useQuery({ queryKey: ['me', 'children'], queryFn: fetchMyChildren, enabled: canReadChildren })

  const value = useMemo(() => {
    const list = kids.data ?? []
    return {
      contexts,
      current,
      role,
      select: (i: number) => {
        setIndex(i)
        setChildId(null)
      },
      children: list,
      child:
        list.find(c => c.studentId === childId) ?? list.find(c => c.schoolId === current?.schoolId) ?? list[0] ?? null,
      // Picking a child in another school also switches to that school
      selectChild: (studentId: string) => {
        const school = list.find(c => c.studentId === studentId)?.schoolId
        const i = contexts.findIndex(c => c.schoolId === school)
        if (i >= 0) setIndex(i)
        setChildId(studentId)
      },
    }
  }, [contexts, current, role, kids.data, childId])
  return <CurrentContext.Provider value={value}>{node}</CurrentContext.Provider>
}

export function useCurrentContext() {
  return useContext(CurrentContext)
}

export function usePermission(key: string | null): boolean {
  const { current } = useCurrentContext()
  if (key === null) return true
  return !!current?.permissions.includes(key)
}

// Renders children only with the permission; the server still enforces it on every request
type CanProps = { permission: string | null; children: ReactNode; fallback?: ReactNode }
export function Can({ permission, children, fallback = null }: CanProps) {
  return <>{usePermission(permission) ? children : fallback}</>
}
