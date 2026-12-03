import { useLocalSearchParams } from 'expo-router'
import { ChildReportCardScreen } from '@/features/report-cards/screens/ChildReportCardScreen'
import { P, RequirePermission } from '@/shared/permissions'

// Guardians only: one child's published report card (cardId from a notice, else the latest)
export default function ChildReportCardRoute() {
  const { studentId, cardId } = useLocalSearchParams<{ studentId: string; cardId?: string }>()
  return (
    <RequirePermission permission={P.childRead}>
      <ChildReportCardScreen studentId={studentId} cardId={cardId} />
    </RequirePermission>
  )
}
