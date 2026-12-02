// "Not available for your role": signed in, but no teacher or parent access in this school.
import { useTranslation } from 'react-i18next'

import { EmptyState, Screen } from '@/shared/ui'
import { ContextSwitcher, SignOutButton } from '@/shared/layout'

export function NoRoleScreen() {
  const { t } = useTranslation('auth')
  return (
    <Screen edges={['top', 'bottom', 'left', 'right']}>
      <EmptyState icon="user-x" title={t('noRoleTitle')} body={t('noRoleBody')} />
      <ContextSwitcher />
      <SignOutButton />
    </Screen>
  )
}
