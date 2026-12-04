// Bottom tabs chosen from the current context's permissions (teacher or parent set); no role = explanation screen.
import { Tabs } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Feather } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { NoRoleScreen } from '@/features/auth/screens/NoRoleScreen'
import { useUnreadCount } from '@/features/notifications/hooks'
import { AppBar } from '@/shared/layout'
import { ALL_TAB_NAMES, tabsFor, useCurrentContext, useMe } from '@/shared/permissions'
import { useTheme } from '@/shared/theme'
import { ErrorState, Loading } from '@/shared/ui'

export default function TabsLayout() {
  const { t } = useTranslation()
  const theme = useTheme()
  const insets = useSafeAreaInsets()
  const me = useMe()
  const { current, role } = useCurrentContext()
  const unread = useUnreadCount(role === 'parent') // badge on the parent notifications tab

  if (!current && me.isPending) return <Loading />
  if (!current && me.isError) return <ErrorState error={me.error} onRetry={() => void me.refetch()} />
  if (!current || !role) return <NoRoleScreen />

  const visible = tabsFor(current.permissions)
  const hidden = ALL_TAB_NAMES.filter(n => !visible.some(v => v.name === n))
  return (
    <Tabs
      screenOptions={{
        lazy: true, // a tab's screen mounts on first visit
        header: ({ options }) => <AppBar title={options.title ?? ''} showSwitcher />,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarActiveBackgroundColor: theme.colors.mist,
        tabBarItemStyle: { borderRadius: 22, marginVertical: 3 },
        tabBarInactiveTintColor: theme.colors.textMuted,
        sceneStyle: { backgroundColor: theme.colors.background },
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          height: 60 + insets.bottom,
          backgroundColor: theme.colors.glass,
          borderWidth: 1,
          borderColor: theme.colors.border,
          borderTopColor: theme.colors.border,
          borderRadius: 26,
          marginHorizontal: 8,
          marginVertical: 5,
          maxWidth: 720,
          width: '96%',
          alignSelf: 'center',
          paddingHorizontal: 4,
        },
      }}
    >
      {visible.map(tab => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: t(tab.titleKey),
            tabBarAccessibilityLabel: t(tab.titleKey),
            tabBarIcon: ({ color, size }) => <Feather name={tab.icon} color={String(color)} size={size} />,
            tabBarBadge: role === 'parent' && tab.name === 'messages' && unread > 0 ? unread : undefined,
          }}
        />
      ))}
      {/* Routes not allowed for this role stay registered but have no tab button */}
      {hidden.map(name => (
        <Tabs.Screen key={name} name={name} options={{ href: null }} />
      ))}
    </Tabs>
  )
}
