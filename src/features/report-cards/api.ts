// Report cards API (contract: school-backend/docs/contracts/report-cards.md): a child's published cards, read only.
import { apiRequest } from '@/shared/api'
import type { Absence } from '@/features/exams/api'

// GET /me/children/:studentId/report-cards: published cards, latest version of each
export type ReportCardItem = {
  cardId: string
  title: string
  version: number
  publishedAt: string
  outOfDate: boolean
}

export type PromotionDecision = 'promoted' | 'detained' | 'promoted-with-condition' | 'not-decided'

// GET /me/children/:studentId/report-cards/:cardId: the card snapshot (same shape as the web print page)
export type ReportCard = {
  cardId: string
  version: number
  superseded: boolean
  title: string
  school: { name: string; logoUrl: string | null; address: string | null }
  year: string
  student: {
    studentId: string
    displayName: string
    admissionNo: string | null
    section: string
    rollNo: string | null
  }
  columns: { examId: string; examName: string }[]
  subjects: {
    subjectName: string
    results: {
      examId: string
      marks: number | null
      maxMarks: number | null
      absence: Absence | null
      grade: string | null
    }[]
  }[]
  totals: { examId: string; percent: number | null; grade: string | null; passed: boolean | null }[]
  attendance: { workingDays: number; presentDays: number; percent: number | null } | null
  coScholastic: { area: string; grade: string | null }[]
  remark: string | null
  promotion: { decision: PromotionDecision; note: string | null } | null
  signatures: string[]
  issuedAt: string
  outOfDate?: boolean // flagged when an exam was re-published after this card
}

const cardsPath = (studentId: string) => `/me/children/${encodeURIComponent(studentId)}/report-cards`

export async function fetchChildReportCards(studentId: string): Promise<ReportCardItem[]> {
  return (await apiRequest<{ items: ReportCardItem[] }>(cardsPath(studentId))).items
}

export function fetchChildReportCard(studentId: string, cardId: string): Promise<ReportCard> {
  return apiRequest<ReportCard>(`${cardsPath(studentId)}/${encodeURIComponent(cardId)}`)
}
