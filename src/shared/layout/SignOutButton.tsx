// Sign out; with unsent items the user chooses to keep them (sent at next sign-in) or delete them.
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/shared/auth'
import { useOutbox } from '@/shared/offline'
import { Button, ConfirmSheet } from '@/shared/ui'

export function SignOutButton() {
  const { t } = useTranslation('auth')
  const { signOut } = useAuth()
  const { pending } = useOutbox()
  const [asking, setAsking] = useState(false)
  const count = pending.length

  const close = (discard: boolean) => {
    setAsking(false)
    void signOut({ discard })
  }

  return (
    <>
      <Button testID="sign-out" kind="secondary" label={t('signOut')} onPress={() => setAsking(true)} />
      <ConfirmSheet
        visible={asking}
        title={t('signOutTitle')}
        message={count ? `${t('signOutPending', { count })} ${t('signOutPendingKeep')}` : t('signOutBody')}
        actions={
          count
            ? [
                { label: t('keepAndSignOut'), onPress: () => close(false) },
                { label: t('deleteAndSignOut'), kind: 'danger', onPress: () => close(true) },
              ]
            : [{ label: t('signOut'), kind: 'danger', onPress: () => close(false) }]
        }
        onCancel={() => setAsking(false)}
      />
    </>
  )
}
