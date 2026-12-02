import { useTranslation } from 'react-i18next'
import { P, RequirePermission } from '@/shared/permissions'
import { EmptyState, Screen } from '@/shared/ui'

// TODO: build src/features/calendar/screens and render it here
export default function CalendarRoute() {
  const { t } = useTranslation()
  return (
    <RequirePermission permission={P.calendarRead}>
      <Screen>
        <EmptyState icon="tool" title={t('common:comingSoon')} body={t('common:comingSoonBody')} />
      </Screen>
    </RequirePermission>
  )
}
