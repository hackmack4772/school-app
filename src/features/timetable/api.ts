// Timetable API (contract: school-backend/docs/contracts/timetable.md, "As built"): a teacher's day and a child's week.
import { apiRequest } from '@/shared/api'

// One lesson of the version in effect; the teachers come from the group's teaching assignment
export type TimetableEntry = {
  weekday: number // 1 = Monday ... 7 = Sunday
  periodId: string
  periodLabel: string
  startsAt: string // 'HH:MM', school local time
  endsAt: string
  groupId: string
  groupName: string
  courseId: string
  subjectName: string
  sectionId: string
  sectionName: string
  roomId: string | null
  roomName: string | null
  teachers: { membershipId: string; displayName: string }[]
}

// GET /schools/:schoolId/timetable/me/today (no entries on a day off)
export type MyToday = { date: string; weekday: number; entries: TimetableEntry[] }

// GET /me/children/:studentId/timetable: every lesson in effect today whose group includes the child
export type ChildTimetable = {
  studentId: string
  displayName: string
  sectionId: string
  sectionName: string
  date: string // YYYY-MM-DD, the school's today
  entries: TimetableEntry[]
}

export function fetchMyToday(schoolId: string): Promise<MyToday> {
  return apiRequest<MyToday>(`/schools/${encodeURIComponent(schoolId)}/timetable/me/today`)
}

export function fetchChildTimetable(studentId: string): Promise<ChildTimetable> {
  return apiRequest<ChildTimetable>(`/me/children/${encodeURIComponent(studentId)}/timetable`)
}
