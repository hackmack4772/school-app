import { MoreScreen } from '@/features/more/screens/MoreScreen'
import { RequirePermission } from '@/shared/permissions'

// Any signed-in user: sign out and switch school must always be reachable
export default function MoreRoute() {
  return (
    <RequirePermission permission={null}>
      <MoreScreen />
    </RequirePermission>
  )
}
