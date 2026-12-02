import { useTranslation } from 'react-i18next'
import { P, RequirePermission } from '@/shared/permissions'
import { EmptyState, Screen } from '@/shared/ui'

// TODO: build src/features/messages/screens and render it here
export default function MessagesRoute() {
  const { t } = useTranslation()
  return (
    <RequirePermission permission={P.messagesRead}>
      <Screen>
        <EmptyState icon="tool" title={t('common:comingSoon')} body={t('common:comingSoonBody')} />
      </Screen>
    </RequirePermission>
  )
}
