import { LeaveScreen } from '@/features/leave/screens/LeaveScreen'
import { P, RequirePermission } from '@/shared/permissions'

// Guardians only: leave requests for the selected child
export default function LeaveRoute() {
  return (
    <RequirePermission permission={P.childRead}>
      <LeaveScreen />
    </RequirePermission>
  )
}
