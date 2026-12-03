import { useLocalSearchParams } from 'expo-router'
import { ChildTimetableScreen } from '@/features/timetable/screens/ChildTimetableScreen'
import { P, RequirePermission } from '@/shared/permissions'

// Guardians only: one child's weekly timetable
export default function ChildTimetableRoute() {
  const { studentId } = useLocalSearchParams<{ studentId: string }>()
  return (
    <RequirePermission permission={P.childRead}>
      <ChildTimetableScreen studentId={studentId} />
    </RequirePermission>
  )
}
