import { HomeScreen } from '@/features/home/screens/HomeScreen'
import { RequirePermission } from '@/shared/permissions'

// Any signed-in user; the content is chosen by role
export default function HomeRoute() {
  return (
    <RequirePermission permission={null}>
      <HomeScreen />
    </RequirePermission>
  )
}
