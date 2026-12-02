import { useTranslation } from 'react-i18next'
import { P, RequirePermission } from '@/shared/permissions'
import { EmptyState, Screen } from '@/shared/ui'

// TODO: build src/features/classes/screens and render it here
export default function ClassesRoute() {
  const { t } = useTranslation()
  return (
    <RequirePermission permission={P.attendanceRead}>
      <Screen>
        <EmptyState icon="tool" title={t('common:comingSoon')} body={t('common:comingSoonBody')} />
      </Screen>
    </RequirePermission>
  )
}
