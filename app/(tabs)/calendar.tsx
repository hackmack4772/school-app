import { CalendarScreen } from '@/features/calendar/screens/CalendarScreen'
import { P, RequirePermission, useCurrentContext } from '@/shared/permissions'

// Parents read their children's calendar; teachers read their school's (acad.section.read, read only)
export default function CalendarRoute() {
  const { role } = useCurrentContext()
  return (
    <RequirePermission permission={role === 'teacher' ? P.sectionRead : P.calendarRead}>
      <CalendarScreen />
    </RequirePermission>
  )
}
