import { NewAnnouncementScreen } from '@/features/messages/screens/NewAnnouncementScreen'
import { P, RequirePermission } from '@/shared/permissions'

// Staff: the server checks the audience against the sender's sections, groups or send key
export default function NewAnnouncementRoute() {
  return (
    <RequirePermission permission={P.sectionRead}>
      <NewAnnouncementScreen />
    </RequirePermission>
  )
}
