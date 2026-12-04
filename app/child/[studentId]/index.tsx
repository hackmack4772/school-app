import { useLocalSearchParams } from 'expo-router'
import { ChildProfileScreen } from '@/features/profile/screens/ChildProfileScreen'
import { P, RequirePermission } from '@/shared/permissions'

// Guardians only: the child's profile as the parent may read it
export default function ChildProfileRoute() {
  const { studentId } = useLocalSearchParams<{ studentId: string }>()
  return (
    <RequirePermission permission={P.childRead}>
      <ChildProfileScreen studentId={studentId} />
    </RequirePermission>
  )
}
