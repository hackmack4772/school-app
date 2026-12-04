import '../global.css'
// Root: providers, global error boundary, toasts, and a stack that only exposes signed-in routes with a session.
import { useEffect, useState, type ReactNode } from 'react'
import { Stack } from 'expo-router'
import { DarkTheme, DefaultTheme, ThemeProvider as NavigationTheme } from '@react-navigation/native'
import { QueryClientProvider } from '@tanstack/react-query'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { usePushRegistration } from '@/features/notifications/hooks'
import { RestoringScreen } from '@/features/auth/screens/RestoringScreen'
import { createQueryClient } from '@/shared/api'
import { AuthProvider, useAuth } from '@/shared/auth'
import { restoreLanguage } from '@/shared/i18n' // also initialises i18next
import { AccountLanguage, AppBar } from '@/shared/layout'
import { useOutboxSync } from '@/shared/offline'
import { PermissionsProvider } from '@/shared/permissions'
import { ThemeProvider, useTheme } from '@/shared/theme'
import { useBrandColor } from '@/shared/theme/brand'
import { ToastHost } from '@/shared/ui'

export { AppErrorBoundary as ErrorBoundary } from '@/shared/ui'

export default function RootLayout() {
  const [queryClient] = useState(createQueryClient)
  useEffect(() => void restoreLanguage(), [])
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <PermissionsProvider>
            <BrandedTheme>
              <RootStack />
              <ToastHost />
              <AccountLanguage />
            </BrandedTheme>
          </PermissionsProvider>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  )
}

// The organisation's brand colour replaces the default primary colour
function BrandedTheme({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider brandColor={useBrandColor()}>
      <NavigationColors>{children}</NavigationColors>
    </ThemeProvider>
  )
}

// Navigation containers (screen backgrounds, tab bar) follow the same tokens
function NavigationColors({ children }: { children: ReactNode }) {
  const t = useTheme()
  const base = t.dark ? DarkTheme : DefaultTheme
  const colors = {
    ...base.colors,
    primary: t.colors.primary,
    background: t.colors.background,
    card: t.colors.surface,
    text: t.colors.text,
    border: t.colors.border,
  }
  return <NavigationTheme value={{ ...base, colors }}>{children}</NavigationTheme>
}

function RootStack() {
  const { t } = useTranslation()
  const { status, personId } = useAuth()
  useOutboxSync(personId)
  usePushRegistration(status === 'signedIn')
  if (status === 'loading') return <RestoringScreen />
  const signedIn = status === 'signedIn'
  return (
    <Stack
      screenOptions={{
        header: ({ options, navigation, back }) => (
          <AppBar title={options.title ?? ''} onBack={back ? navigation.goBack : undefined} />
        ),
      }}
    >
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="attendance/[sectionId]" options={{ title: t('attendance:registerTitle') }} />
        <Stack.Screen
          name="attendance/period/[date]/[periodId]/[groupId]"
          options={{ title: t('attendance:periodTitle') }}
        />
        <Stack.Screen name="leave" options={{ title: t('leave:title') }} />
        <Stack.Screen name="timetable/[studentId]" options={{ title: t('timetable:title') }} />
        <Stack.Screen name="results/[studentId]" options={{ title: t('exams:resultsTitle') }} />
        <Stack.Screen name="report-card/[studentId]" options={{ title: t('reportCards:title') }} />
        <Stack.Screen name="child/[studentId]/index" options={{ title: t('profile:title') }} />
        <Stack.Screen name="child/[studentId]/consent" options={{ title: t('profile:consent.title') }} />
        <Stack.Screen name="child/[studentId]/correction" options={{ title: t('profile:correction.title') }} />
        <Stack.Screen name="marks" options={{ title: t('exams:myMarks') }} />
        <Stack.Screen name="mark-sheet/[paperId]/[groupId]" options={{ title: t('exams:sheetTitle') }} />
        <Stack.Screen name="announcement/[id]" options={{ title: t('notifications:announcementTitle') }} />
        <Stack.Screen name="announcements/new" options={{ title: t('messages:newTitle') }} />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)/login" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)/activate" options={{ title: t('auth:activate') }} />
      </Stack.Protected>
    </Stack>
  )
}
