// Notifications API (contracts: attendance-complete.md, messages-announcements.md): the signed-in person's own rows.
import { apiRequest } from '@/shared/api'

// GET /me/notifications?unread=
export type AppNotification = {
  id: string
  kind: string // 'absence', 'leave_decision', 'announcement', 'exam_results' ({ studentId, schoolId, examId, version }) , 'report_card', 'calendar_event', 'consent_recorded' or 'profile_correction' (both { studentId, schoolId }); other kinds are listed as is

  title: string
  body: string
  data: {
    studentId?: string
    schoolId?: string
    date?: string
    examId?: string // kind 'exam_results', with version
    version?: number
    cardId?: string // kind 'report_card': { studentId, schoolId, cardId }
    eventId?: string // kind 'calendar_event': { schoolId, eventId, startsOn, change }
    startsOn?: string
    change?: 'new' | 'changed' | 'cancelled'
    announcementId?: string // kind 'announcement': { announcementId, schoolId, emergency, for }
    emergency?: boolean
    for?: string | null // "For Aarav (9-B) and Diya (6-A)" for guardians, null for staff
  }
  readAt: string | null
  createdAt: string
}

// GET /me/announcements/:id: the full text for a recipient (404 when withdrawn or not delivered to me)
export type AnnouncementDetail = {
  announcementId: string
  organisationId: string
  schoolId: string
  title: string
  body: string
  emergency: boolean
  audienceLabel: string
  for: string | null
  author: string
  sentAt: string
  notificationId: string
  readAt: string | null
}

export async function fetchNotifications(): Promise<AppNotification[]> {
  return (await apiRequest<{ items: AppNotification[] }>('/me/notifications')).items
}

// POST /me/notifications/:id/read (repeatable: marking twice is harmless, so no outbox)
export function markNotificationRead(id: string): Promise<unknown> {
  return apiRequest(`/me/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' })
}

export function fetchAnnouncement(id: string): Promise<AnnouncementDetail> {
  return apiRequest<AnnouncementDetail>(`/me/announcements/${encodeURIComponent(id)}`)
}
