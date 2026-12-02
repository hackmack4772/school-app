// Writes the server refused (4xx): the user sees why and can retry or dismiss each one.
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { makeStyles } from '@/shared/theme'
import { AppText, Button, Card } from '@/shared/ui'
import { useOutbox } from '../hooks'
import { outbox } from '../instance'

export function NeedsAttentionList() {
  const { t } = useTranslation()
  const s = useStyles()
  const { needsAttention } = useOutbox()
  if (needsAttention.length === 0) return null
  return (
    <Card testID="needs-attention">
      <AppText variant="subtitle" color="danger" accessibilityRole="header">
        {t('offline:needsAttention')}
      </AppText>
      <AppText variant="caption" color="textMuted">
        {t('offline:needsAttentionHint')}
      </AppText>
      {needsAttention.map(item => (
        <View key={item.id} style={s.row}>
          <AppText>{item.label}</AppText>
          <AppText variant="caption" color="textMuted">
            {item.conflict ? t('offline:conflict') : t(`errors:${item.code}`, { defaultValue: item.message })}
          </AppText>
          <View style={s.actions}>
            {!item.conflict && (
              <Button
                kind="secondary"
                label={t('common:retry')}
                onPress={() => {
                  outbox.retry(item.id)
                  void outbox.flush({ force: true })
                }}
              />
            )}
            <Button kind="secondary" label={t('common:dismiss')} onPress={() => outbox.dismiss(item.id)} />
          </View>
        </View>
      ))}
    </Card>
  )
}

const useStyles = makeStyles(t => ({
  row: { gap: t.spacing.xs, paddingTop: t.spacing.sm, borderTopWidth: 1, borderTopColor: t.colors.border },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
}))
