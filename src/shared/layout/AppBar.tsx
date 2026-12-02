// Top bar for every screen: back, title, optional actions and the school/child switcher.
import type { ReactNode } from 'react'
import { I18nManager, Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Feather } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { makeStyles, useTheme } from '@/shared/theme'
import { AppText } from '@/shared/ui'
import { ContextSwitcher } from './ContextSwitcher'

type Props = { title: string; onBack?: () => void; actions?: ReactNode; showSwitcher?: boolean }

export function AppBar({ title, onBack, actions, showSwitcher }: Props) {
  const s = useStyles()
  const t = useTheme()
  const { t: tr } = useTranslation()
  const insets = useSafeAreaInsets()
  return (
    <View style={[s.bar, { paddingTop: insets.top + t.spacing.sm }]}>
      <View style={s.row}>
        {onBack && (
          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel={tr('common:back')}
            style={s.icon}
            hitSlop={t.spacing.sm}
          >
            <Feather
              name={I18nManager.isRTL ? 'arrow-right' : 'arrow-left'}
              size={t.layout.iconSize}
              color={t.colors.text}
            />
          </Pressable>
        )}
        <AppText variant="title" accessibilityRole="header" style={s.title} numberOfLines={2}>
          {title}
        </AppText>
        {actions}
      </View>
      {showSwitcher && <ContextSwitcher />}
    </View>
  )
}

const useStyles = makeStyles(t => ({
  bar: {
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.lg,
    paddingBottom: t.spacing.md,
    backgroundColor: t.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: t.colors.border,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  title: { flex: 1 },
  icon: { minWidth: t.touch.min, minHeight: t.touch.min, alignItems: 'center', justifyContent: 'center' },
}))
