// Screen-level guard: every route renders its screen inside this with the screen's permission key.
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { EmptyState, Loading, Screen } from '@/shared/ui'
import { Can, useCurrentContext, useMe } from './PermissionsProvider'

export function RequirePermission({ permission, children }: { permission: string | null; children: ReactNode }) {
  const { t } = useTranslation()
  const me = useMe()
  const { current } = useCurrentContext()
  if (me.isPending && !current) return <Loading />
  const denied = (
    <Screen>
      <EmptyState icon="lock" title={t('layout:noAccess')} />
    </Screen>
  )
  return (
    <Can permission={permission} fallback={denied}>
      {children}
    </Can>
  )
}
