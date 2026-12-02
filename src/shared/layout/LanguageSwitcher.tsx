// Language chips; switching to or from Arabic asks to restart so the layout flips direction.
import { useState } from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { languages, restartApp, setLanguage, type Language } from '@/shared/i18n'
import { makeStyles } from '@/shared/theme'
import { ConfirmSheet, StatusChip } from '@/shared/ui'

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation()
  const s = useStyles()
  const [restart, setRestart] = useState(false)

  const choose = async (code: Language) => {
    if (await setLanguage(code)) setRestart(true)
  }

  return (
    <View style={s.row} accessibilityRole="radiogroup" accessibilityLabel={t('common:language')}>
      {languages.map(l => (
        <StatusChip
          key={l.code}
          tone="info"
          label={l.label}
          selected={i18n.language === l.code}
          onPress={() => void choose(l.code)}
          testID={`language-${l.code}`}
        />
      ))}
      <ConfirmSheet
        visible={restart}
        title={t('common:languageRestartTitle')}
        message={t('common:languageRestartBody')}
        actions={[{ label: t('common:restartNow'), onPress: () => void restartApp() }]}
        onCancel={() => setRestart(false)}
      />
    </View>
  )
}

const useStyles = makeStyles(t => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
}))
