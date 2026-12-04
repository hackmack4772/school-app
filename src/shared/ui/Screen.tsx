// Every screen's wrapper: safe area, status bar, scroll or fixed, keyboard avoiding, pull-to-refresh, padding.
import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, View } from 'react-native'
import { SafeAreaView, type Edge } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { makeStyles, useTheme } from '@/shared/theme'

type Props = {
  children: ReactNode
  scroll?: boolean // false for screens that own a FlatList
  padded?: boolean
  refreshing?: boolean
  onRefresh?: () => void
  edges?: Edge[] // the header already covers the top edge on most screens
  footer?: ReactNode // pinned below the content, e.g. a Save button
}

export function Screen({ children, scroll = true, padded = true, refreshing, onRefresh, edges, footer }: Props) {
  const s = useStyles()
  const t = useTheme()
  const content = [s.content, padded && s.padded]
  return (
    <SafeAreaView style={s.screen} edges={edges ?? ['left', 'right', 'bottom']}>
      <View pointerEvents="none" aria-hidden style={s.wash} />
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {scroll ? (
          <ScrollView
            contentContainerStyle={content}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              onRefresh ? (
                <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={t.colors.primary} />
              ) : undefined
            }
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[s.flex, ...content]}>{children}</View>
        )}
        {footer ? <View style={[s.footer, s.padded]}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const useStyles = makeStyles(t => ({
  screen: { flex: 1, backgroundColor: t.colors.background, overflow: 'hidden' },
  wash: {
    position: 'absolute',
    top: -245,
    end: -100,
    width: 490,
    height: 490,
    borderRadius: 245,
    backgroundColor: t.colors.mist,
  },
  flex: { flex: 1 },
  // Content is centred and capped on tablets so lines stay readable
  content: { gap: t.spacing.md, width: '100%', maxWidth: t.layout.maxContentWidth, alignSelf: 'center' },
  padded: { padding: t.spacing.lg },
  footer: { borderTopWidth: 1, borderTopColor: t.colors.border, backgroundColor: t.colors.surface },
}))
