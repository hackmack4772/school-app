// Attendance API: the register save goes through the outbox (works offline, sent once per Idempotency-Key).
import { outbox } from '@/shared/offline'

export const STATUSES = ['present', 'absent', 'late', 'leave'] as const
export type AttendanceStatus = (typeof STATUSES)[number]
export type Mark = { studentId: string; status: AttendanceStatus }
export type RosterStudent = { studentId: string; name: string; rollNo: number }
export type Section = { sectionId: string; name: string }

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

// TODO(backend): replace with GET /schools/:schoolId/sections/:sectionId/roster?date= when it is built
export async function fetchRoster(_schoolId: string, _sectionId: string, _date: string): Promise<RosterStudent[]> {
  return MOCK_ROSTER
}

// TODO(backend): replace with the teacher's sections endpoint when it is built
export async function fetchMySections(_schoolId: string): Promise<Section[]> {
  return MOCK_SECTIONS
}

const MOCK_SECTIONS: Section[] = [
  { sectionId: '5b1f0c2e-0000-4000-8000-000000000a01', name: 'Class 5 A' },
  { sectionId: '5b1f0c2e-0000-4000-8000-000000000a02', name: 'Class 6 B' },
]

const MOCK_ROSTER: RosterStudent[] = [
  { studentId: '7c9e6679-0000-4000-8000-000000000001', name: 'Aarav Sharma', rollNo: 1 },
  { studentId: '7c9e6679-0000-4000-8000-000000000002', name: 'Diya Patel', rollNo: 2 },
  { studentId: '7c9e6679-0000-4000-8000-000000000003', name: 'Ishaan Reddy', rollNo: 3 },
  { studentId: '7c9e6679-0000-4000-8000-000000000004', name: 'Meera Nair', rollNo: 4 },
  { studentId: '7c9e6679-0000-4000-8000-000000000005', name: 'Kabir Singh', rollNo: 5 },
]
