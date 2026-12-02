import { useLocalSearchParams } from 'expo-router'
import { AttendanceRegisterScreen } from '@/features/attendance/screens/AttendanceRegisterScreen'
import { P, RequirePermission } from '@/shared/permissions'

export default function AttendanceRegisterRoute() {
  const { sectionId } = useLocalSearchParams<{ sectionId: string }>()
  return (
    <RequirePermission permission={P.attendanceMark}>
      <AttendanceRegisterScreen sectionId={sectionId} />
    </RequirePermission>
  )
}
