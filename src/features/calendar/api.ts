// School calendar (contract: school-backend/docs/contracts/calendar.md): parents read /me/calendar, staff the school's.
import { apiRequest } from '@/shared/api'

export type EventKind = 'exam' | 'ptm' | 'sports' | 'trip' | 'function' | 'holiday_note' | 'other'
export type CalendarChild = { studentId: string; displayName: string } // assumed shape of "the children it applies to"

// One row of the list: an event or a holiday (weekly offs are not asked for)
export type CalendarEntry =
  | {
      type: 'event'
      eventId: string
      title: string
      kind: EventKind
      startsOn: string // YYYY-MM-DD
      endsOn: string
      startsAt: string | null // HH:MM school local time; null = all day
      endsAt: string | null
      location: string | null
      status: 'active' | 'cancelled'
      cancelledReason: string | null
      children: CalendarChild[]
    }
  | { type: 'holiday'; date: string; name: string; children: CalendarChild[] }

// Items as sent: { kind: 'event' | 'holiday' | 'weekly_off', ... } plus the event or holiday fields
type RawItem = {
  kind: string
  eventKind?: EventKind
  eventId?: string
  title?: string
  startsOn?: string
  endsOn?: string | null
  startsAt?: string | null
  endsAt?: string | null
  location?: string | null
  status?: 'active' | 'cancelled'
  cancelledReason?: string | null
  date?: string
  name?: string
  children?: CalendarChild[]
}

// An event's own kind may sit in eventKind when the item kind says 'event'
function toEntry(i: RawItem): CalendarEntry | null {
  const children = i.children ?? []
  if (i.eventId && i.startsOn)
    return {
      type: 'event',
      eventId: i.eventId,
      title: i.title ?? '',
      kind: i.eventKind ?? (i.kind === 'event' ? 'other' : (i.kind as EventKind)),
      startsOn: i.startsOn,
      endsOn: i.endsOn ?? i.startsOn,
      startsAt: i.startsAt ?? null,
      endsAt: i.endsAt ?? null,
      location: i.location ?? null,
      status: i.status ?? 'active',
      cancelledReason: i.cancelledReason ?? null,
      children,
    }
  if (i.kind === 'holiday' && i.date) return { type: 'holiday', date: i.date, name: i.name ?? '', children }
  return null
}

const toEntries = (r: { items: RawItem[] }) => r.items.map(toEntry).filter((e): e is CalendarEntry => e !== null)

export async function fetchMyCalendar(from: string, to: string): Promise<CalendarEntry[]> {
  return toEntries(await apiRequest<{ items: RawItem[] }>(`/me/calendar?from=${from}&to=${to}`))
}

export async function fetchSchoolCalendar(schoolId: string, from: string, to: string): Promise<CalendarEntry[]> {
  const path = `/schools/${encodeURIComponent(schoolId)}/calendar?from=${from}&to=${to}`
  return toEntries(await apiRequest<{ items: RawItem[] }>(path))
}
