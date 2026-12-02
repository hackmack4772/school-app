// Global error screen for expo-router's ErrorBoundary export: reports the crash, offers a retry.
import { useEffect } from 'react'
import { View } from 'react-native'
import { reportError } from '@/shared/monitoring'
import { makeStyles } from '@/shared/theme'
import { ErrorState } from './states'

export function AppErrorBoundary({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  const s = useStyles()
  useEffect(() => reportError(error, { where: 'error-boundary' }), [error])
  return (
    <View style={s.screen}>
      <ErrorState error={error} onRetry={() => void retry()} />
    </View>
  )
}

const useStyles = makeStyles(t => ({
  screen: { flex: 1, justifyContent: 'center', backgroundColor: t.colors.background },
}))
