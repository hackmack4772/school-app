import { useLocalSearchParams } from 'expo-router'
import { PeriodRegisterScreen } from '@/features/attendance/screens/PeriodRegisterScreen'
import { P, RequirePermission } from '@/shared/permissions'

// Teachers and substitutes: mark one lesson's register (period mode)
export default function PeriodRegisterRoute() {
  const { date, periodId, groupId } = useLocalSearchParams<{ date: string; periodId: string; groupId: string }>()
  return (
    <RequirePermission permission={P.attendanceMark}>
      <PeriodRegisterScreen date={date} periodId={periodId} groupId={groupId} />
    </RequirePermission>
  )
}
