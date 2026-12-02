// More tab: refused writes, language, appearance, sign out.
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { LanguageSwitcher, SignOutButton } from '@/shared/layout'
import { NeedsAttentionList, OfflineBanner } from '@/shared/offline'
import { makeStyles, useThemeMode, type ThemeMode } from '@/shared/theme'
import { AppText, Card, Screen, StatusChip } from '@/shared/ui'

const MODES: { mode: ThemeMode; key: string }[] = [
  { mode: 'system', key: 'themeSystem' },
  { mode: 'light', key: 'themeLight' },
  { mode: 'dark', key: 'themeDark' },
]

export function MoreScreen() {
  const { t } = useTranslation('more')
  const s = useStyles()
  const { mode, setMode } = useThemeMode()
  return (
    <Screen>
      <OfflineBanner />
      <NeedsAttentionList />
      <Card>
        <AppText variant="subtitle">{t('common:language')}</AppText>
        <LanguageSwitcher />
      </Card>
      <Card>
        <AppText variant="subtitle">{t('appearance')}</AppText>
        <View style={s.row} accessibilityRole="radiogroup" accessibilityLabel={t('appearance')}>
          {MODES.map(m => (
            <StatusChip
              key={m.mode}
              tone="info"
              label={t(m.key)}
              selected={mode === m.mode}
              onPress={() => setMode(m.mode)}
            />
          ))}
        </View>
      </Card>
      <SignOutButton />
    </Screen>
  )
}

const useStyles = makeStyles(t => ({ row: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm } }))
