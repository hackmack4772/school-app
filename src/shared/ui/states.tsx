// Empty, error and loading states used by every screen.
import { useEffect, useState } from 'react'
import { ActivityIndicator, Animated, View } from 'react-native'
import { Feather } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { errorMessageKey } from '@/shared/api/messages'
import { makeStyles, useTheme } from '@/shared/theme'
import { Button } from './Button'
import { AppText } from './Text'

type IconName = React.ComponentProps<typeof Feather>['name']

export function EmptyState({ title, body, icon = 'inbox' }: { title: string; body?: string; icon?: IconName }) {
  const s = useStyles()
  const t = useTheme()
  return (
    <View style={s.center} accessibilityRole="summary">
      <Feather name={icon} size={t.layout.iconSize * 2} color={t.colors.textMuted} />
      <AppText variant="subtitle" style={s.centerText}>
        {title}
      </AppText>
      {body ? (
        <AppText color="textMuted" style={s.centerText}>
          {body}
        </AppText>
      ) : null}
    </View>
  )
}

// Shows the translated message for any error (problem+json code, network, unknown)
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useTranslation()
  const s = useStyles()
  const theme = useTheme()
  return (
    <View style={s.center} accessibilityRole="alert">
      <Feather name="alert-triangle" size={theme.layout.iconSize * 2} color={theme.colors.danger} />
      <AppText variant="subtitle" style={s.centerText}>
        {t('errors:title')}
      </AppText>
      <AppText color="textMuted" style={s.centerText}>
        {t(errorMessageKey(error))}
      </AppText>
      {onRetry && <Button kind="secondary" label={t('common:retry')} onPress={onRetry} />}
    </View>
  )
}

export function Loading({ label }: { label?: string }) {
  const s = useStyles()
  const t = useTheme()
  return (
    <View style={[s.center, s.fill]} accessibilityRole="progressbar" accessibilityLabel={label}>
      <ActivityIndicator color={t.colors.primary} />
      {label ? <AppText color="textMuted">{label}</AppText> : null}
    </View>
  )
}

// Pulsing grey lines while a list loads
export function LoadingSkeleton({ lines = 4 }: { lines?: number }) {
  const s = useStyles()
  const [opacity] = useState(() => new Animated.Value(0.4))
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 600, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.4, duration: 600, useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [opacity])
  return (
    <View style={s.skeleton} accessibilityRole="progressbar">
      {Array.from({ length: lines }, (_, i) => (
        <Animated.View key={i} style={[s.line, { opacity, width: `${90 - (i % 3) * 20}%` }]} />
      ))}
    </View>
  )
}

const useStyles = makeStyles(t => ({
  center: { alignItems: 'center', justifyContent: 'center', gap: t.spacing.md, padding: t.spacing.xl },
  centerText: { textAlign: 'center' },
  fill: { flex: 1, backgroundColor: t.colors.background },
  skeleton: { gap: t.spacing.md, padding: t.spacing.lg },
  line: { height: t.layout.skeletonLine, borderRadius: t.radius.sm, backgroundColor: t.colors.border },
}))
