import { useLocalSearchParams } from 'expo-router'
import { ConsentScreen } from '@/features/profile/screens/ConsentScreen'
import { P, RequirePermission } from '@/shared/permissions'

// Guardians only: consent answers for one child
export default function ConsentRoute() {
  const { studentId } = useLocalSearchParams<{ studentId: string }>()
  return (
    <RequirePermission permission={P.childRead}>
      <ConsentScreen studentId={studentId} />
    </RequirePermission>
  )
}
