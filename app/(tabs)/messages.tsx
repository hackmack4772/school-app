import { AnnouncementsScreen } from '@/features/messages/screens/AnnouncementsScreen'
import { NotificationsScreen } from '@/features/notifications/screens/NotificationsScreen'
import { P, RequirePermission, useCurrentContext } from '@/shared/permissions'

// Parents get their notifications here; teachers get the announcements they sent
export default function MessagesRoute() {
  const { role } = useCurrentContext()
  if (role === 'parent')
    return (
      <RequirePermission permission={P.childRead}>
        <NotificationsScreen />
      </RequirePermission>
    )
  return (
    <RequirePermission permission={P.sectionRead}>
      <AnnouncementsScreen />
    </RequirePermission>
  )
}
