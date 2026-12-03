// Attendance API (contracts: people-module.md, attendance-complete.md): sections, register, and the save via the outbox.
import { apiRequest } from '@/shared/api'
import { outbox } from '@/shared/offline'

// Fixed list (BR-039); quick-mark order: the common ones first
export const STATUSES = ['present', 'absent', 'late', 'half_day', 'leave', 'medical_leave', 'on_duty'] as const
export type AttendanceStatus = (typeof STATUSES)[number]
export type Mark = { studentId: string; status: AttendanceStatus; code?: string }

// GET /schools/{schoolId}/sections?mine=true
export type Section = { sectionId: string; name: string; studentCount: number; isClassTeacher: boolean }
type Page<T> = { items: T[]; nextCursor: string | null }

// GET /schools/{schoolId}/sections/{sectionId}/attendance?date=
export type RegisterStudent = {
  studentId: string
  displayName: string
  firstName: string
  lastName: string
  rollNumber: number
  admissionNumber: string
  status: AttendanceStatus | null // null = not marked yet
  suggested?: AttendanceStatus | null // approved leave for this date pre-fills the mark
  code?: string | null // period register only: short reason code kept with the status
}
export type Register = {
  sectionId: string
  sectionName: string
  date: string
  submittedAt: string | null
  locked?: boolean // past the edit window: changes only through an office correction
  isHoliday?: boolean
  markingMode?: 'daily' | 'period' // period: the day is derived from the lessons, no daily register
  students: RegisterStudent[]
}

// GET /schools/{schoolId}/attendance/periods/{date}/{periodId}/{groupId} (contract: period-attendance-substitution.md, As built)
export type Teacher = { membershipId: string; displayName: string | null }
export type PeriodRegister = {
  date: string
  periodId: string
  periodLabel: string
  startsAt: string // 'HH:MM', school local time
  endsAt: string
  groupId: string
  groupName: string
  sectionId: string
  sectionName: string
  subjectName: string
  roomName: string | null
  teachers: Teacher[]
  substitute: Teacher | null // who covers the lesson that date
  periodMode: boolean // false: the grade takes a daily register
  canMark: boolean // may mark right now: relationship, period mode, not locked, open
  locked: boolean
  open: boolean // from 10 minutes before the start (school clock)
  markedAt: string | null
  markedBy: Teacher | null
  students: RegisterStudent[]
}

// One register per lesson per day
export const periodKey = (date: string, periodId: string, groupId: string) =>
  `attendance-period:${date}:${periodId}:${groupId}`

const periodPath = (schoolId: string, date: string, periodId: string, groupId: string) =>
  `/schools/${schoolId}/attendance/periods/${encodeURIComponent(date)}/${encodeURIComponent(periodId)}/${encodeURIComponent(groupId)}`

export function fetchPeriodRegister(schoolId: string, date: string, periodId: string, groupId: string) {
  return apiRequest<PeriodRegister>(periodPath(schoolId, date, periodId, groupId))
}

export async function queuePeriodAttendance(input: {
  schoolId: string
  date: string
  periodId: string
  groupId: string
  marks: Mark[]
  label: string
}) {
  const item = await outbox.enqueue({
    method: 'PUT',
    path: periodPath(input.schoolId, input.date, input.periodId, input.groupId),
    body: { marks: input.marks },
    dedupeKey: periodKey(input.date, input.periodId, input.groupId),
    label: input.label,
  })
  void outbox.flush()
  return item
}

// One register per section per day: a second save of the same day replaces the queued one
export const registerKey = (sectionId: string, date: string) => `attendance:${sectionId}:${date}`

export async function queueAttendance(input: {
  schoolId: string
  sectionId: string
  date: string
  marks: Mark[]
  label: string
}) {
  const item = await outbox.enqueue({
    method: 'POST',
    path: `/schools/${input.schoolId}/sections/${input.sectionId}/attendance`,
    body: { date: input.date, marks: input.marks },
    dedupeKey: registerKey(input.sectionId, input.date),
    label: input.label,
  })
  void outbox.flush()
  return item
}

export function fetchRegister(schoolId: string, sectionId: string, date: string): Promise<Register> {
  return apiRequest<Register>(`/schools/${schoolId}/sections/${sectionId}/attendance?date=${encodeURIComponent(date)}`)
}

// The caller's class-teacher sections, all pages
export async function fetchMySections(schoolId: string): Promise<Section[]> {
  const items: Section[] = []
  let cursor: string | null = null
  do {
    const after: string = cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''
    const page: Page<Section> = await apiRequest<Page<Section>>(
      `/schools/${schoolId}/sections?mine=true&limit=100${after}`,
    )
    items.push(...page.items)
    cursor = page.nextCursor
  } while (cursor)
  return items
}
