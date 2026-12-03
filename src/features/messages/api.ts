// Teacher announcements (contract: school-backend/docs/contracts/messages-announcements.md, "As built"): sent list,
// audiences, send via the outbox.
import { apiRequest } from '@/shared/api'
import { outbox } from '@/shared/offline'

export type AnnouncementStatus = 'pending_approval' | 'sent' | 'rejected' | 'withdrawn'
export type AudienceKind = 'school' | 'grade' | 'section' | 'group' | 'staff'

// GET /schools/{schoolId}/announcements?mine=true (newest first, max 200)
export type SentAnnouncement = {
  announcementId: string
  title: string
  audience: { kind: AudienceKind; id: string | null; label: string } // label as it was at send time
  authorPersonId: string
  authorName: string
  status: AnnouncementStatus
  emergency: boolean
  createdAt: string
  sentAt: string | null // null until sent (waiting for approval, rejected)
  recipients: number
  readCount: number
  canDecide: boolean
  canWithdraw: boolean
}

// GET /schools/{schoolId}/announcements/audiences: only what the caller may send to
export type Audience = { kind: AudienceKind; id: string | null; label: string; recipients: number }

export type NewAnnouncement = { audience: Audience; title: string; body: string }

export const audienceKey = (a: Pick<Audience, 'kind' | 'id'>) => `${a.kind}:${a.id ?? ''}`

export async function fetchMyAnnouncements(schoolId: string): Promise<SentAnnouncement[]> {
  return (await apiRequest<{ items: SentAnnouncement[] }>(`/schools/${schoolId}/announcements?mine=true`)).items
}

// canSendEmergency is not used: the app sends no emergency announcements
export async function fetchAudiences(schoolId: string): Promise<Audience[]> {
  const path = `/schools/${schoolId}/announcements/audiences`
  return (await apiRequest<{ items: Audience[]; canSendEmergency: boolean }>(path)).items
}

// POST answers 201 { announcementId, status, recipients }; the outbox sends the Idempotency-Key header
// One queued item per draft; title and body are free text the contract needs and sit on the phone only until sent
export async function queueAnnouncement(input: NewAnnouncement & { schoolId: string; draftId: string; label: string }) {
  const { kind, id } = input.audience
  const item = await outbox.enqueue({
    method: 'POST',
    path: `/schools/${input.schoolId}/announcements`,
    body: { audience: id ? { kind, id } : { kind }, title: input.title, body: input.body },
    dedupeKey: `announcement:${input.schoolId}:${input.draftId}`,
    label: input.label,
  })
  void outbox.flush()
  return item
}
