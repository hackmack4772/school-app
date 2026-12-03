// Exams and marks API (contract: school-backend/docs/contracts/exams.md): teacher mark sheets and a child's results.
import { randomUUID } from 'expo-crypto'
import { apiRequest } from '@/shared/api'
import { outbox } from '@/shared/offline'

export const ABSENCES = ['AB', 'ML', 'EX'] as const // absent, medical leave, exempt (never a zero, BR-053)
export type Absence = (typeof ABSENCES)[number]
export type SheetStatus = 'open' | 'submitted' | 'verified'
export type MarkInput = { studentId: string; marks?: number; absence?: Absence }

// GET /schools/:schoolId/assessment/my-mark-sheets: the caller's sheets across open exams
export type MyMarkSheet = {
  examId: string
  examName: string
  marksFrom: string // YYYY-MM-DD, the exam's marks window
  marksUntil: string
  paperId: string
  subjectName: string
  gradeName: string
  date: string | null // paper date, when scheduled
  groupId: string
  groupName: string
  status: SheetStatus
  entered: number
  total: number
}

// GET /schools/:schoolId/assessment/sheets/:paperId/:groupId
export type SheetStudent = {
  studentId: string
  displayName: string
  admissionNo: string | null
  marks: number | null
  absence: Absence | null
}
export type Who = { membershipId: string; displayName: string }
export type MarkSheet = {
  sheet: {
    paperId: string
    groupId: string
    groupName: string
    status: SheetStatus
    enteredBy: Who[]
    submittedBy: Who | null
    submittedAt: string | null
    verifiedBy: Who | null
    verifiedAt: string | null
    reason: string | null // send-back or unlock reason
  }
  // Paper fields plus its exam and the marks window
  paper: {
    paperId: string
    subjectName: string
    gradeName: string
    maxMarks: number
    passMarks: number
    examId: string
    examName: string
    examStatus: string
    marksFrom: string
    marksUntil: string
  }
  students: SheetStudent[]
  canEdit: boolean
  canVerify: boolean
}

// GET /me/children/:studentId/results: published exams only
export type PaperResult = {
  subjectName: string
  marks: number | null
  maxMarks: number
  absence: Absence | null
  grade: string | null
  passed: boolean | null // null for an exempt paper (left out of the totals)
}
export type ExamResult = {
  examId: string
  examName: string
  publishedAt: string
  outOfDate: boolean
  percent: number | null
  grade: string | null
  passed: boolean
  papers: PaperResult[]
}

const base = (schoolId: string) => `/schools/${encodeURIComponent(schoolId)}/assessment`
const sheetPath = (schoolId: string, paperId: string, groupId: string) =>
  `${base(schoolId)}/sheets/${encodeURIComponent(paperId)}/${encodeURIComponent(groupId)}`

// One queued save per sheet: a second save replaces the unsent one
export const sheetKey = (paperId: string, groupId: string) => `marks:${paperId}:${groupId}`

export async function fetchMyMarkSheets(schoolId: string): Promise<MyMarkSheet[]> {
  return (await apiRequest<{ items: MyMarkSheet[] }>(`${base(schoolId)}/my-mark-sheets`)).items
}

export function fetchMarkSheet(schoolId: string, paperId: string, groupId: string): Promise<MarkSheet> {
  return apiRequest<MarkSheet>(sheetPath(schoolId, paperId, groupId))
}

// Partial save (PUT) through the outbox, so marks typed offline are not lost
export async function queueMarks(input: {
  schoolId: string
  paperId: string
  groupId: string
  marks: MarkInput[]
  label: string
}) {
  const item = await outbox.enqueue({
    method: 'PUT',
    path: sheetPath(input.schoolId, input.paperId, input.groupId),
    body: { marks: input.marks },
    dedupeKey: sheetKey(input.paperId, input.groupId),
    label: input.label,
  })
  return item
}

// Submit needs the server's answer at once (window closed, marks missing), so it is sent directly
export function submitSheet(schoolId: string, paperId: string, groupId: string) {
  return apiRequest(`${sheetPath(schoolId, paperId, groupId)}/submit`, {
    method: 'POST',
    headers: { 'Idempotency-Key': randomUUID() },
  })
}

export async function fetchChildResults(studentId: string): Promise<ExamResult[]> {
  return (await apiRequest<{ items: ExamResult[] }>(`/me/children/${encodeURIComponent(studentId)}/results`)).items
}
