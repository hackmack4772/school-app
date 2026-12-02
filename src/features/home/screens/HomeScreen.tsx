// Home tab: a placeholder dashboard per role; cards sit in two columns on tablets.
import { View } from 'react-native'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useCurrentContext, usePermission, P } from '@/shared/permissions'
import { NeedsAttentionList, OfflineBanner } from '@/shared/offline'
import { makeStyles } from '@/shared/theme'
import { AppText, Card, ListItem, Screen, useBreakpoint } from '@/shared/ui'

export function HomeScreen() {
  const { role } = useCurrentContext()
  return (
    <Screen>
      <OfflineBanner />
      <NeedsAttentionList />
      {role === 'teacher' ? <TeacherHome /> : <ParentHome />}
    </Screen>
  )
}

// TODO: today's classes, registers not yet marked, unread messages
function TeacherHome() {
  const { t } = useTranslation('home')
  const canMark = usePermission(P.attendanceMark)
  return (
    <>
      <AppText variant="title" accessibilityRole="header">
        {t('teacherTitle')}
      </AppText>
      <AppText color="textMuted">{t('teacherBody')}</AppText>
      <Grid>
        {canMark && (
          <Card onPress={() => router.navigate('/attendance')} accessibilityLabel={t('registersCard')}>
            <AppText variant="subtitle">{t('registersCard')}</AppText>
            <AppText color="textMuted">{t('registersBody')}</AppText>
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
}))
