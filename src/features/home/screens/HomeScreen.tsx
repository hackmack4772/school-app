// Home tab: a placeholder dashboard per role; cards sit in two columns on tablets.
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useCurrentContext, usePermission, P } from '@/shared/permissions'
import { NeedsAttentionList, OfflineBanner } from '@/shared/offline'
import { makeStyles } from '@/shared/theme'
import { AppText, Button, Card, ListItem, Screen, useBreakpoint } from '@/shared/ui'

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
  return (
    <>
      <AppText variant="title" accessibilityRole="header">
        {t('teacherTitle')}
      </AppText>
      <AppText color="textMuted">{t('teacherBody')}</AppText>
      {today}
      <Grid>
        {canMark && (
          <Card onPress={() => router.navigate('/attendance')} accessibilityLabel={t('registersCard')}>
            <AppText variant="subtitle">{t('registersCard')}</AppText>
            <AppText color="textMuted">{t('registersBody')}</AppText>
          </Card>
        )}
        {canEnterMarks && (
          <Card testID="marks-card" onPress={() => router.navigate('/marks')} accessibilityLabel={t('marksCard')}>
            <AppText variant="subtitle">{t('marksCard')}</AppText>
            <AppText color="textMuted">{t('marksBody')}</AppText>
          </Card>
        )}
        <Card>
          <AppText variant="subtitle">{t('messagesCard')}</AppText>
          <AppText color="textMuted">{t('messagesBody')}</AppText>
        </Card>
      </Grid>
    </>
  )
}

// TODO: the selected child's attendance, fees due and school news
function ParentHome() {
  const { t } = useTranslation('home')
  const { child, children, selectChild } = useCurrentContext()
  const s = useStyles()
  return (
    <>
      <AppText variant="title" accessibilityRole="header">
        {t('parentTitle', { name: child?.displayName ?? '' })}
      </AppText>
      <AppText color="textMuted">{t('parentBody')}</AppText>
      {children.length > 0 && (
        <Card testID="children-list">
          <AppText variant="subtitle" accessibilityRole="header">
            {t('childrenTitle')}
          </AppText>
          {children.map(c => (
            <ListItem
              key={c.studentId}
              testID={`home-child-${c.studentId}`}
              title={c.displayName}
              subtitle={t('childSchool', { section: c.sectionName, school: c.schoolName })}
              selected={c.studentId === child?.studentId}
              onPress={children.length > 1 ? () => selectChild(c.studentId) : undefined}
              trailing={
                <View style={s.links}>
                  <Button
                    kind="secondary"
                    testID={`home-child-timetable-${c.studentId}`}
                    label={t('timetableLink')}
                    onPress={() => router.navigate(`/timetable/${encodeURIComponent(c.studentId)}`)}
                  />
                  <Button
                    kind="secondary"
                    testID={`home-child-results-${c.studentId}`}
                    label={t('resultsLink')}
                    onPress={() => router.navigate(`/results/${encodeURIComponent(c.studentId)}`)}
                  />
                  <Button
                    kind="secondary"
                    testID={`home-child-report-card-${c.studentId}`}
                    label={t('reportCardLink')}
                    onPress={() => router.navigate(`/report-card/${encodeURIComponent(c.studentId)}`)}
                  />
                </View>
              }
            />
          ))}
        </Card>
      )}
      <Grid>
        <Card>
          <AppText variant="subtitle">{t('attendanceCard')}</AppText>
          <AppText color="textMuted">{t('attendanceBody')}</AppText>
        </Card>
        <Card>
          <AppText variant="subtitle">{t('feesCard')}</AppText>
          <AppText color="textMuted">{t('feesBody')}</AppText>
        </Card>
        {child && (
          <Card testID="leave-card" onPress={() => router.navigate('/leave')} accessibilityLabel={t('leaveCard')}>
            <AppText variant="subtitle">{t('leaveCard')}</AppText>
            <AppText color="textMuted">{t('leaveBody')}</AppText>
          </Card>
        )}
      </Grid>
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
  links: { gap: t.spacing.sm },
}))
