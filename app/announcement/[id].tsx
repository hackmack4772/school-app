import { useLocalSearchParams } from 'expo-router'
import { AnnouncementScreen } from '@/features/notifications/screens/AnnouncementScreen'
import { P, RequirePermission } from '@/shared/permissions'

// Guardians only: one announcement opened from Notifications
export default function AnnouncementRoute() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return (
    <RequirePermission permission={P.childRead}>
      <AnnouncementScreen id={id} />
    </RequirePermission>
  )
}
