import { MyMarksScreen } from '@/features/exams/screens/MyMarksScreen'
import { P, RequirePermission } from '@/shared/permissions'

// Teachers: mark sheets of the open exams
export default function MyMarksRoute() {
  return (
    <RequirePermission permission={P.marksEnter}>
      <MyMarksScreen />
    </RequirePermission>
  )
}
