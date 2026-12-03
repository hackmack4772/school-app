// Calendar hooks: the next 90 days for a parent (all children) or a teacher (current school), grouped by month.
import { useQuery } from '@tanstack/react-query'
import { useCurrentContext } from '@/shared/permissions'
import { fetchMyCalendar, fetchSchoolCalendar, type CalendarEntry } from './api'

export const DAYS_AHEAD = 90

// Local calendar day as YYYY-MM-DD (not UTC)
export function isoDay(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function useCalendar() {
  const { current, role } = useCurrentContext()
  const schoolId = current?.schoolId ?? null
  const today = new Date()
  const from = isoDay(today)
  const to = isoDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() + DAYS_AHEAD))
  return useQuery({
    queryKey: ['calendar', role, role === 'teacher' ? schoolId : 'me', from],
    queryFn: () => (role === 'teacher' ? fetchSchoolCalendar(schoolId!, from, to) : fetchMyCalendar(from, to)),
    enabled: role === 'parent' || (role === 'teacher' && !!schoolId),
  })
}

export const startOf = (e: CalendarEntry) => (e.type === 'event' ? e.startsOn : e.date)
const sortKey = (e: CalendarEntry) => `${startOf(e)} ${e.type === 'holiday' ? '' : (e.startsAt ?? '')}`

// Sections keyed by month ('YYYY-MM'), in date order; holidays and all-day events come first on a day
export function groupByMonth(entries: CalendarEntry[]) {
  const sections: { month: string; data: CalendarEntry[] }[] = []
  for (const e of [...entries].sort((a, b) => sortKey(a).localeCompare(sortKey(b)))) {
    const month = startOf(e).slice(0, 7)
    const last = sections[sections.length - 1]
    if (last?.month === month) last.data.push(e)
    else sections.push({ month, data: [e] })
  }
  return sections
}
