import { useLocalSearchParams } from 'expo-router'
import { CorrectionScreen } from '@/features/profile/screens/CorrectionScreen'
import { P, RequirePermission } from '@/shared/permissions'

// Guardians only: ask the school to correct one child's details
export default function CorrectionRoute() {
  const { studentId } = useLocalSearchParams<{ studentId: string }>()
  return (
    <RequirePermission permission={P.childRead}>
      <CorrectionScreen studentId={studentId} />
    </RequirePermission>
  )
}
