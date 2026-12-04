// Role-specific home with the current child's records or the teacher's classes.
import type { ReactNode } from 'react'
import { I18nManager, Pressable, View } from 'react-native'
import { Feather } from '@expo/vector-icons'
import { SchoolBanner } from '@/shared/ui/SchoolBanner'
import { Separator } from '@/shared/ui/primitives/Separator'
import UserRound from 'lucide-react-native/icons/user-round'
import CalendarDays from 'lucide-react-native/icons/calendar-days'
import ChartNoAxesColumn from 'lucide-react-native/icons/chart-no-axes-column'
import FileText from 'lucide-react-native/icons/file-text'
import ChevronRight from 'lucide-react-native/icons/chevron-right'
import ChevronLeft from 'lucide-react-native/icons/chevron-left'
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useCurrentContext, usePermission, P } from '@/shared/permissions'
import { NeedsAttentionList, OfflineBanner } from '@/shared/offline'
import { makeStyles, useTheme } from '@/shared/theme'
import { AppText, Card, Screen, useBreakpoint } from '@/shared/ui'

// `today` is the teacher's timetable card, passed in by the route (features do not import each other)
export function HomeScreen({ today }: { today?: ReactNode }) {
  const { role } = useCurrentContext()
  return (
    <Screen>
      <OfflineBanner />
      <NeedsAttentionList />
      {role === 'teacher' ? <TeacherHome today={today} /> : <ParentHome />}
    </Screen>
  )
}

// TODO: registers not yet marked, unread messages
function TeacherHome({ today }: { today?: ReactNode }) {
  const { t } = useTranslation('home')
  const canMark = usePermission(P.attendanceMark)
  const canEnterMarks = usePermission(P.marksEnter)
  const canReadMessages = usePermission(P.sectionRead)
  const theme = useTheme()
  return (
    <>
      <SchoolBanner title={t('teacherTitle')} />
      {today}
      <Grid>
        {canMark && (
          <Card onPress={() => router.navigate('/attendance')} accessibilityLabel={t('registersCard')}>
            <Feather name="check-square" size={22} color={theme.colors.primary} />
            <AppText variant="subtitle">{t('registersCard')}</AppText>
            <AppText color="textMuted">{t('registersBody')}</AppText>
          </Card>
        )}
        {canEnterMarks && (
          <Card testID="marks-card" onPress={() => router.navigate('/marks')} accessibilityLabel={t('marksCard')}>
            <Feather name="edit-3" size={22} color={theme.colors.primary} />
            <AppText variant="subtitle">{t('marksCard')}</AppText>
            <AppText color="textMuted">{t('marksBody')}</AppText>
          </Card>
        )}
        {canReadMessages && (
          <Card onPress={() => router.navigate('/messages')} accessibilityLabel={t('messagesCard')}>
            <Feather name="message-circle" size={22} color={theme.colors.primary} />
            <AppText variant="subtitle">{t('messagesCard')}</AppText>
          </Card>
        )}
      </Grid>
    </>
  )
}

function ParentHome() {
  const { t } = useTranslation('home')
  const { child, children } = useCurrentContext()
  const s = useStyles()
  const theme = useTheme()
  const selected = child ?? children[0]
  if (!selected) return <SchoolBanner title={t('childrenTitle')} />
  const id = encodeURIComponent(selected.studentId)
  const links = [
    { label: t('profileLink'), icon: UserRound, action: () => router.navigate(`/child/${id}`), key: 'profile' },
    {
      label: t('timetableLink'),
      icon: CalendarDays,
      action: () => router.navigate(`/timetable/${id}`),
      key: 'timetable',
    },
    {
      label: t('resultsLink'),
      icon: ChartNoAxesColumn,
      action: () => router.navigate(`/results/${id}`),
      key: 'results',
    },
    {
      label: t('reportCardLink'),
      icon: FileText,
      action: () => router.navigate(`/report-card/${id}`),
      key: 'report-card',
    },
  ] as const
  return (
    <>
      <SchoolBanner
        title={selected.displayName}
        detail={t('childSchool', { section: selected.sectionName, school: selected.schoolName })}
      >
        <View style={s.avatar}>
          <Feather name="book-open" size={22} color={theme.colors.bannerText} />
        </View>
      </SchoolBanner>
      <AppText variant="subtitle" accessibilityRole="header" style={s.sectionTitle}>
        {t('essentials')}
      </AppText>
      <Animated.View entering={FadeInDown.duration(180).reduceMotion(ReduceMotion.System)}>
        <Card>
          {links.map((link, index) => {
            const Icon = link.icon
            const Chevron = I18nManager.isRTL ? ChevronLeft : ChevronRight
            return (
              <View key={link.key}>
                {index > 0 && <Separator />}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={link.label}
                  testID={'home-child-' + link.key + '-' + selected.studentId}
                  onPress={link.action}
                  className="min-h-14 flex-row items-center gap-4 py-2"
                  style={({ pressed }) => ({
                    opacity: pressed ? 0.65 : 1,
                  })}
                >
                  <View style={[s.icon, s[link.key]]}>
                    <Icon size={19} color={theme.colors.text} strokeWidth={1.7} />
                  </View>
                  <View className="flex-1">
                    <AppText>{link.label}</AppText>
                  </View>
                  <Chevron size={16} color={theme.colors.textMuted} />
                </Pressable>
              </View>
            )
          })}
        </Card>
      </Animated.View>
      <Card testID="leave-card" onPress={() => router.navigate('/leave')} accessibilityLabel={t('leaveCard')}>
        <View style={s.leave}>
          <Feather name="send" size={22} color={theme.colors.primary} />
          <View style={s.leaveText}>
            <AppText variant="subtitle">{t('leaveCard')}</AppText>
            <AppText color="textMuted">{t('leaveBody')}</AppText>
          </View>
          <Feather
            name={I18nManager.isRTL ? 'chevron-left' : 'chevron-right'}
            size={18}
            color={theme.colors.textMuted}
          />
        </View>
      </Card>
    </>
  )
}

function Grid({ children }: { children: React.ReactNode }) {
  const s = useStyles()
  const { isTablet } = useBreakpoint()
  return <View style={isTablet ? s.grid : s.stack}>{children}</View>
}

const useStyles = makeStyles(t => ({
  stack: { gap: t.spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.md },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.bubble,
    borderWidth: 1,
    borderColor: t.colors.bubbleEdge,
    marginBottom: t.spacing.md,
  },
  sectionTitle: { marginTop: t.spacing.sm },
  profile: { backgroundColor: t.colors.peach },
  timetable: { backgroundColor: t.colors.lilac },
  results: { backgroundColor: t.colors.mint },
  'report-card': { backgroundColor: t.colors.butter },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.mist,
  },
  leave: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  leaveText: { flex: 1, gap: t.spacing.xs },
}))
