import { HomeScreen } from '@/features/home/screens/HomeScreen'
import { TodayCard } from '@/features/timetable/components/TodayCard'
import { RequirePermission } from '@/shared/permissions'

// Any signed-in user; the content is chosen by role (features do not import each other, so the route joins them)
export default function HomeRoute() {
  return (
    <RequirePermission permission={null}>
      <HomeScreen today={<TodayCard />} />
    </RequirePermission>
  )
}
