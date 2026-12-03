import { useLocalSearchParams } from 'expo-router'
import { MarkSheetScreen } from '@/features/exams/screens/MarkSheetScreen'
import { P, RequirePermission } from '@/shared/permissions'

// Teachers: enter one paper's marks for one group
export default function MarkSheetRoute() {
  const { paperId, groupId } = useLocalSearchParams<{ paperId: string; groupId: string }>()
  return (
    <RequirePermission permission={P.marksEnter}>
      <MarkSheetScreen paperId={paperId} groupId={groupId} />
    </RequirePermission>
  )
}
