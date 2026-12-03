// Timetable hooks: a teacher's day, a child's week, the clock and the helpers that order periods.
import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { formatDate } from '@/shared/i18n'
import { fetchChildTimetable, fetchMyToday, type TimetableEntry } from './api'

export function useMyToday(schoolId: string | null) {
  return useQuery({
    queryKey: ['timetable', 'today', schoolId],
    queryFn: () => fetchMyToday(schoolId!),
    enabled: !!schoolId,
    select: d => ({ ...d, entries: byTime(d.entries) }),
  })
}

export function useChildTimetable(studentId: string) {
  return useQuery({
    queryKey: ['me', 'timetable', studentId],
    queryFn: () => fetchChildTimetable(studentId),
    enabled: !!studentId,
  })
}

// The time now, refreshed every minute so the current period moves on its own
export function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(id)
  }, [])
  return now
}

const byTime = <T extends TimetableEntry>(entries: T[]) =>
  [...entries].sort((a, b) => a.startsAt.localeCompare(b.startsAt))

// The period running at this moment (start included, end excluded); device time is taken as school time
export function currentPeriodId(entries: TimetableEntry[], now: Date): string | null {
  const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  return entries.find(e => e.startsAt <= hm && hm < e.endsAt)?.periodId ?? null
}

// Days that have periods (1 = Monday first), each with its periods in time order
export function groupByWeekday(entries: TimetableEntry[]): { weekday: number; entries: TimetableEntry[] }[] {
  const days = [...new Set(entries.map(e => e.weekday))].sort((a, b) => a - b)
  return days.map(weekday => ({ weekday, entries: byTime(entries.filter(e => e.weekday === weekday)) }))
}

// 1 = Monday .. 7 = Sunday for a 'YYYY-MM-DD' day
export const isoWeekday = (date: string) => new Date(`${date}T00:00:00`).getDay() || 7

// 29 Nov 2026 was a Sunday, so 29 Nov + n is weekday n (1 = Monday .. 7 = Sunday) in the current language
export const weekdayName = (weekday: number, style: 'short' | 'long' = 'short') =>
  formatDate(new Date(2026, 10, 29 + weekday), { weekday: style })

// 'HH:mm' in the current language's clock style
export const formatTime = (hm: string) => {
  const [h, m] = hm.split(':').map(Number)
  return formatDate(new Date(2026, 0, 1, h, m), { timeStyle: 'short' })
}
