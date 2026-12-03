// New announcement: audience (only what the server offers), title and body; queued in the outbox and sent when online.
import { TextInput, View } from 'react-native'
import { router } from 'expo-router'
import { useTranslation } from 'react-i18next'
import { formatNumber } from '@/shared/i18n'
import { OfflineBanner } from '@/shared/offline'
import { useCurrentContext } from '@/shared/permissions'
import { makeStyles, useTheme } from '@/shared/theme'
import { AppText, Button, EmptyState, ErrorState, LoadingSkeleton, Screen, StatusChip } from '@/shared/ui'
import { audienceKey } from '../api'
import { BODY_MAX, TITLE_MAX, useAudiences, useNewAnnouncementForm } from '../hooks'

export function NewAnnouncementScreen() {
  const { t } = useTranslation('messages')
  const s = useStyles()
  const schoolId = useCurrentContext().current?.schoolId ?? null
  const audiences = useAudiences(schoolId)
  const form = useNewAnnouncementForm(schoolId, () => router.back())

  if (audiences.isPending) return <LoadingSkeleton lines={4} />
  if (!audiences.data) return <ErrorState error={audiences.error} onRetry={() => void audiences.refetch()} />
  if (!audiences.data.length) return <EmptyState icon="users" title={t('noAudience')} body={t('noAudienceBody')} />

  return (
    <Screen
      footer={
        <Button testID="announcement-send" label={t('send')} busy={form.saving} onPress={() => void form.submit()} />
      }
    >
      <OfflineBanner />
      <View style={s.field} accessibilityRole="radiogroup" accessibilityLabel={t('audience')}>
        <AppText variant="caption" color="textMuted">
          {t('audience')}
        </AppText>
        <AppText variant="caption" color="textMuted">
          {t('audiencePlaceholder')}
        </AppText>
        <View style={s.chips}>
          {audiences.data.map(a => (
            <StatusChip
              key={audienceKey(a)}
              testID={`audience-${audienceKey(a)}`}
              tone="info"
              label={`${a.label} (${formatNumber(a.recipients)})`}
              accessibilityLabel={t('audienceOption', { label: a.label, count: a.recipients })}
              selected={!!form.audience && audienceKey(form.audience) === audienceKey(a)}
              onPress={() => form.setAudience(a)}
            />
          ))}
        </View>
        {form.errors.audience ? (
          <AppText variant="caption" color="danger" testID="announcement-audience-error">
            {t(form.errors.audience)}
          </AppText>
        ) : null}
      </View>
      <Field
        testID="announcement-title"
        label={t('title')}
        placeholder={t('titlePlaceholder')}
        value={form.title}
        error={form.errors.title}
        maxLength={TITLE_MAX}
        onChange={form.setTitle}
      />
      <Field
        testID="announcement-body"
        label={t('body')}
        placeholder={t('bodyPlaceholder')}
        value={form.body}
        error={form.errors.body}
        maxLength={BODY_MAX}
        onChange={form.setBody}
        multiline
      />
    </Screen>
  )
}

type FieldProps = {
  testID: string
  label: string
  placeholder: string
  value: string
  error?: string
  maxLength: number
  multiline?: boolean
  onChange: (v: string) => void
}

function Field({ testID, label, placeholder, value, error, maxLength, multiline, onChange }: FieldProps) {
  const { t } = useTranslation()
  const s = useStyles()
  const theme = useTheme()
  return (
    <View style={s.field}>
      <AppText variant="caption" color="textMuted">
        {label}
      </AppText>
      <TextInput
        testID={testID}
        accessibilityLabel={label}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textMuted}
        value={value}
        onChangeText={onChange}
        maxLength={maxLength}
        multiline={multiline}
        style={[s.input, multiline && s.multiline, error ? s.invalid : null]}
      />
      {error ? (
        <AppText variant="caption" color="danger" testID={`${testID}-error`}>
          {t(error)}
        </AppText>
      ) : null}
    </View>
  )
}

const useStyles = makeStyles(t => ({
  field: { gap: t.spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  input: {
    ...t.typography.body,
    minHeight: t.touch.min,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.sm,
    color: t.colors.text,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.border,
    borderRadius: t.radius.md,
    textAlign: 'auto',
  },
  multiline: { minHeight: t.touch.min * 4, textAlignVertical: 'top' },
  invalid: { borderColor: t.colors.danger },
}))
