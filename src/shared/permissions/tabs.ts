// Bottom tabs per role. Every tab declares its permission key; the role is decided from the context's keys.
import type { ComponentProps } from 'react'
import type { Feather } from '@expo/vector-icons'
import { P } from './keys'

export type Role = 'teacher' | 'parent'
export type TabName = 'index' | 'attendance' | 'classes' | 'messages' | 'fees' | 'calendar' | 'more'
export type TabDef = {
  name: TabName // file name in app/(tabs)/
  titleKey: string // i18n key in the 'layout' namespace
  icon: ComponentProps<typeof Feather>['name']
  permission: string | null // null = any signed-in user with a role
}

export const TABS: Record<Role, TabDef[]> = {
  teacher: [
    { name: 'index', titleKey: 'layout:home', icon: 'home', permission: null },
    { name: 'attendance', titleKey: 'layout:attendance', icon: 'check-square', permission: P.attendanceMark },
    { name: 'classes', titleKey: 'layout:classes', icon: 'book-open', permission: P.attendanceRead },
    // Announcements the teacher sent; the list endpoint needs acad.section.read
    { name: 'messages', titleKey: 'layout:messages', icon: 'message-circle', permission: P.sectionRead },
    // School calendar, read only; staff read it with acad.section.read
    { name: 'calendar', titleKey: 'layout:calendar', icon: 'calendar', permission: P.sectionRead },
    { name: 'more', titleKey: 'layout:more', icon: 'menu', permission: null },
  ],
  parent: [
    { name: 'index', titleKey: 'layout:home', icon: 'home', permission: null },
    { name: 'fees', titleKey: 'layout:fees', icon: 'credit-card', permission: P.feesRead },
    // Guardians see their notifications in the messages slot until parent messaging exists
    { name: 'messages', titleKey: 'layout:notifications', icon: 'bell', permission: P.childRead },
    { name: 'calendar', titleKey: 'layout:calendar', icon: 'calendar', permission: P.calendarRead },
    { name: 'more', titleKey: 'layout:more', icon: 'menu', permission: null },
  ],
}

export const ALL_TAB_NAMES: TabName[] = ['index', 'attendance', 'classes', 'messages', 'fees', 'calendar', 'more']

// Teacher wins when a person is both (a teacher whose child studies at the same school)
export function roleOf(permissions: readonly string[]): Role | null {
  if (permissions.includes(P.attendanceMark)) return 'teacher'
  if (permissions.includes(P.childRead) || permissions.includes(P.feesPayOnline)) return 'parent'
  return null
}

// Tabs to show, in order; no role = no tabs (the app shows "not available for your role")
export function tabsFor(permissions: readonly string[]): TabDef[] {
  const role = roleOf(permissions)
  if (!role) return []
  return TABS[role].filter(t => t.permission === null || permissions.includes(t.permission))
}
