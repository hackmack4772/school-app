// Leave for the selected child: request form (saved on the phone when offline) and the child's requests.
import { TextInput, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { formatDate } from '@/shared/i18n'
import { OfflineBanner } from '@/shared/offline'
import { childLabel, useCurrentContext } from '@/shared/permissions'
import { makeStyles, useTheme } from '@/shared/theme'
import { AppText, Button, Card, EmptyState, ErrorState, ListItem, Screen, StatusChip, type Tone } from '@/shared/ui'
import type { LeaveStatus } from '../api'
import { useLeaveForm, useLeaveRequests, usePendingLeave } from '../hooks'

const tone: Record<LeaveStatus, Tone> = { pending: 'warning', approved: 'success', rejected: 'danger' }

export function LeaveScreen() {
  const { t } = useTranslation('leave')
  const { child } = useCurrentContext()
  const studentId = child?.studentId ?? null
  const query = useLeaveRequests(studentId)
  const pending = usePendingLeave(studentId)
  const form = useLeaveForm(studentId, child?.displayName ?? '')
  const range = (from: string, to: string) =>
    from === to ? formatDate(from) : t('range', { from: formatDate(from), to: formatDate(to) })

  if (!child) return <EmptyState icon="users" title={t('noChild')} />

  return (
    <Screen refreshing={query.isRefetching} onRefresh={() => void query.refetch()}>
      <OfflineBanner />
      <AppText variant="title" accessibilityRole="header">
        {childLabel(child)}
      </AppText>
      <Card>
        <AppText variant="subtitle" accessibilityRole="header">
          {t('requestTitle')}
        </AppText>
        <Field
          testID="leave-from"
          label={t('from')}
          placeholder={t('datePlaceholder')}
          value={form.values.from}
          error={form.errors.from}
          onChange={v => form.set('from', v)}
        />
        <Field
          testID="leave-to"
          label={t('to')}
          placeholder={t('datePlaceholder')}
          value={form.values.to}
          error={form.errors.to}
          onChange={v => form.set('to', v)}
        />
        <Field
          testID="leave-reason"
          label={t('reason')}
          placeholder={t('reasonPlaceholder')}
          value={form.values.reason}
          error={form.errors.reason}
          onChange={v => form.set('reason', v)}
          multiline
        />
        <Button testID="leave-submit" label={t('submit')} busy={form.saving} onPress={() => void form.submit()} />
      </Card>

      <AppText variant="subtitle" accessibilityRole="header">
        {t('listTitle')}
      </AppText>
      {pending.map(p => (
        <ListItem
          key={`${p.from}:${p.to}`}
          testID={`leave-queued-${p.from}`}
          title={range(p.from, p.to)}
          subtitle={p.reason}
          trailing={<StatusChip tone="warning" label={t('waiting')} />}
        />
      ))}
      {query.isError && !query.data ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : query.data?.length === 0 && pending.length === 0 ? (
        <AppText color="textMuted">{t('none')}</AppText>
      ) : (
        query.data?.map(r => (
          <ListItem
            key={r.id}
            testID={`leave-${r.id}`}
            title={range(r.from, r.to)}
            subtitle={r.reason}
            trailing={<StatusChip testID={`leave-status-${r.id}`} tone={tone[r.status]} label={t(r.status)} />}
          />
        ))
      )}
    </Screen>
  )
}

type FieldProps = {
  testID: string
  label: string
  placeholder: string
  value: string
  error?: string
  multiline?: boolean
  onChange: (v: string) => void
}

function Field({ testID, label, placeholder, value, error, multiline, onChange }: FieldProps) {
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
        multiline={multiline}
        style={[s.input, error ? s.invalid : null]}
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
  invalid: { borderColor: t.colors.danger },
}))
