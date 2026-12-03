// Language chips; signed in, the choice is saved to the account. Switching to or from Urdu asks to restart.
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { errorMessageKey } from '@/shared/api'
import { useAuth } from '@/shared/auth'
import i18n, { isLanguage, languages, restartApp, setLanguage, type Language } from '@/shared/i18n'
import { savePreferredLocale, useMe } from '@/shared/permissions'
import { makeStyles } from '@/shared/theme'
import { ConfirmSheet, StatusChip, toast } from '@/shared/ui'

export function LanguageSwitcher() {
  const { t, i18n: current } = useTranslation()
  const { status } = useAuth()
  const queryClient = useQueryClient()
  const s = useStyles()
  const [restart, setRestart] = useState(false)
  const [busy, setBusy] = useState(false)

  const choose = async (code: Language) => {
    if (status !== 'signedIn') {
      if (await setLanguage(code)) setRestart(true)
      return
    }
    if (busy || code === current.language) return
    const previous = current.language
    setBusy(true)
    await i18n.changeLanguage(code) // shown at once; stored and direction applied only once the account saved it
    try {
      await savePreferredLocale(code)
      void queryClient.invalidateQueries({ queryKey: ['me'], exact: true })
      if (await setLanguage(code)) setRestart(true)
      toast.show(i18n.t('common:languageSaved'), 'success')
    } catch (e) {
      await i18n.changeLanguage(previous)
      toast.show(i18n.t(errorMessageKey(e)), 'danger')
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={s.row} accessibilityRole="radiogroup" accessibilityLabel={t('common:language')}>
      {languages.map(l => (
        <StatusChip
          key={l.code}
          tone="info"
          label={l.label}
          selected={current.language === l.code}
          onPress={() => void choose(l.code)}
          testID={`language-${l.code}`}
        />
      ))}
      <RestartSheet visible={restart} onCancel={() => setRestart(false)} />
    </View>
  )
}

// After sign-in (and on every /me reload) the app speaks the account's effective language
export function AccountLanguage() {
  const { data } = useMe()
  const locale = data?.effectiveLocale
  const [restart, setRestart] = useState(false)
  useEffect(() => {
    if (!isLanguage(locale) || locale === i18n.language) return
    void setLanguage(locale).then(changed => changed && setRestart(true))
  }, [locale])
  return <RestartSheet visible={restart} onCancel={() => setRestart(false)} />
}

function RestartSheet({ visible, onCancel }: { visible: boolean; onCancel: () => void }) {
  const { t } = useTranslation()
  return (
    <ConfirmSheet
      visible={visible}
      title={t('common:languageRestartTitle')}
      message={t('common:languageRestartBody')}
      actions={[{ label: t('common:restartNow'), onPress: () => void restartApp() }]}
      onCancel={onCancel}
    />
  )
}

const useStyles = makeStyles(t => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
}))
