// The teacher's sections; tap one to open today's register.
import { FlatList, View } from 'react-native'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { useCurrentContext } from '@/shared/permissions'
import { OfflineBanner } from '@/shared/offline'
import { makeStyles } from '@/shared/theme'
import { AppText, EmptyState, ErrorState, ListItem, LoadingSkeleton, Screen } from '@/shared/ui'
import { useMySections } from '../hooks'

export function SectionsScreen() {
  const { t } = useTranslation('attendance')
  const s = useStyles()
  const sections = useMySections(useCurrentContext().current?.schoolId ?? null)
  if (sections.isPending) return <LoadingSkeleton />
  if (!sections.data) return <ErrorState error={sections.error} onRetry={() => void sections.refetch()} />
  return (
    <Screen scroll={false} padded={false}>
      <FlatList
        data={sections.data}
        keyExtractor={x => x.sectionId}
        contentContainerStyle={s.list}
        refreshing={sections.isRefetching}
        onRefresh={() => void sections.refetch()}
        ItemSeparatorComponent={() => <View style={s.gap} />}
        ListHeaderComponent={
          <View style={s.header}>
            <OfflineBanner />
            <AppText color="textMuted">{t('pickSection')}</AppText>
          </View>
        }
        ListEmptyComponent={<EmptyState icon="calendar" title={t('noSections')} />}
        renderItem={({ item }) => (
          <ListItem
            testID={`section-${item.sectionId}`}
            title={item.name}
            subtitle={t('studentCount', { count: item.studentCount })}
            onPress={() => router.push({ pathname: '/attendance/[sectionId]', params: { sectionId: item.sectionId } })}
          />
        )}
      />
    </Screen>
  )
}

const useStyles = makeStyles(t => ({
  list: { padding: t.spacing.lg, width: '100%', maxWidth: t.layout.maxContentWidth, alignSelf: 'center' },
  header: { gap: t.spacing.md, paddingBottom: t.spacing.md },
  gap: { height: t.spacing.sm },
}))
