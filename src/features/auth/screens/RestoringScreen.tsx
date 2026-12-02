// Shown while the saved session is read from secure storage at start-up.
import { useTranslation } from 'react-i18next'
import { Loading } from '@/shared/ui'

export function RestoringScreen() {
  const { t } = useTranslation('auth')
  return <Loading label={t('restoring')} />
}
