// Snackbar service: toast.show('...') from anywhere; <ToastHost /> in the root layout renders it.
import { useEffect, useSyncExternalStore } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { makeStyles, motion, useTheme } from '@/shared/theme'
import type { Tone } from './StatusChip'
import { AppText } from './Text'

type Toast = { id: number; message: string; tone: Tone }
let current: Toast | null = null
let nextId = 1
const listeners = new Set<() => void>()
const emit = () => listeners.forEach(fn => fn())

export const toast = {
  show(message: string, tone: Tone = 'neutral') {
    current = { id: nextId++, message, tone }
    emit()
  },
  hide() {
    current = null
    emit()
  },
}

const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

export function ToastHost() {
  const item = useSyncExternalStore(subscribe, () => current)
  const s = useStyles()
  const t = useTheme()
  const insets = useSafeAreaInsets()
  useEffect(() => {
    if (!item) return
    const timer = setTimeout(toast.hide, motion.toastMs)
    return () => clearTimeout(timer)
  }, [item])
  if (!item) return null
  const bg = item.tone === 'danger' ? t.colors.danger : item.tone === 'success' ? t.colors.success : t.colors.text
  return (
    <View pointerEvents="none" style={[s.wrap, { bottom: insets.bottom + t.spacing.xxl * 2 }]}>
      <View style={[s.toast, { backgroundColor: bg }]} accessibilityLiveRegion="polite" accessibilityRole="alert">
        <AppText style={s.text}>{item.message}</AppText>
      </View>
    </View>
  )
}

const useStyles = makeStyles(t => ({
  wrap: { position: 'absolute', left: t.spacing.lg, right: t.spacing.lg, alignItems: 'center' },
  toast: {
    paddingHorizontal: t.spacing.lg,
    paddingVertical: t.spacing.md,
    borderRadius: t.radius.md,
    maxWidth: t.layout.maxContentWidth,
  },
  text: { color: t.colors.background },
}))
