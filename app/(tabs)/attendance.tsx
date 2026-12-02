import { SectionsScreen } from '@/features/attendance/screens/SectionsScreen'
import { P, RequirePermission } from '@/shared/permissions'

export default function AttendanceRoute() {
  return (
    <RequirePermission permission={P.attendanceMark}>
      <SectionsScreen />
    </RequirePermission>
  )
}
