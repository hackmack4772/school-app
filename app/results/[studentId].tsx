import { useLocalSearchParams } from 'expo-router'
import { ChildResultsScreen } from '@/features/exams/screens/ChildResultsScreen'
import { P, RequirePermission } from '@/shared/permissions'

// Guardians only: one child's published exam results
export default function ChildResultsRoute() {
  const { studentId } = useLocalSearchParams<{ studentId: string }>()
  return (
    <RequirePermission permission={P.childRead}>
      <ChildResultsScreen studentId={studentId} />
    </RequirePermission>
  )
}
