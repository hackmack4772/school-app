// Ask the school to correct a child's details: the form (one open request at a time) and the past requests.
import { useState } from 'react'
import { TextInput, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { ApiError, errorMessageKey } from '@/shared/api'
import { formatDate } from '@/shared/i18n'
import { OfflineBanner } from '@/shared/offline'
import { makeStyles, useTheme } from '@/shared/theme'
import { AppText, Banner, Button, Card, ErrorState, LoadingSkeleton, Screen, StatusChip, type Tone } from '@/shared/ui'
import type { ChildProfile, Correction } from '../api'
import {
  ADDRESS_PARTS,
  CHOICE_FIELDS,
  NOTE_MAX,
  TEXT_FIELDS,
  useChildProfile,
  useCorrectionForm,
  useCorrections,
} from '../hooks'

const TONE: Record<Correction['status'], Tone> = { pending: 'warning', approved: 'success', rejected: 'danger' }

export function CorrectionScreen({ studentId }: { studentId: string }) {
  const { t } = useTranslation('profile')
  const profile = useChildProfile(studentId)
  const list = useCorrections(studentId)
  const [sent, setSent] = useState(false)
  const reload = () => void Promise.all([profile.refetch(), list.refetch()])

  if (profile.isPending || list.isPending) return <LoadingSkeleton lines={6} />
  if (!profile.data || !list.data) return <ErrorState error={profile.error ?? list.error} onRetry={reload} />
  const waiting = list.data.some(c => c.status === 'pending')

  return (
    <Screen refreshing={profile.isRefetching || list.isRefetching} onRefresh={reload}>
      <OfflineBanner />
      <AppText variant="title" accessibilityRole="header">
        {profile.data.displayName}
      </AppText>
      {sent ? (
        <Banner tone="success" testID="correction-sent">
          {t('correction.sent')}
        </Banner>
      ) : null}
      {waiting ? (
        <Banner tone="warning" testID="correction-waiting">
          {t('correction.waiting')}
        </Banner>
      ) : (
        <CorrectionForm studentId={studentId} profile={profile.data} onSent={() => setSent(true)} />
      )}

      <AppText variant="subtitle" accessibilityRole="header">
        {t('correction.listTitle')}
      </AppText>
      {list.data.length === 0 ? <AppText color="textMuted">{t('correction.none')}</AppText> : null}
      {list.data.map(c => (
        <PastRequest key={c.requestId} request={c} />
      ))}
    </Screen>
  )
}

type FormProps = { studentId: string; profile: ChildProfile; onSent: () => void }

function CorrectionForm({ studentId, profile, onSent }: FormProps) {
  const { t } = useTranslation('profile')
  const s = useStyles()
  const form = useCorrectionForm(studentId, profile, onSent)
  const field = (name: string, label = t(`field.${name}`)) => (
    <Field
      key={name}
      testID={`correction-${name}`}
      label={label}
      placeholder={t(`placeholder.${name}`)}
      value={form.values[name] ?? ''}
      error={form.errors[name]}
      multiline={name === 'note'}
      onChange={v => form.set(name, v)}
    />
  )
  const refusedForGood = form.failure instanceof ApiError && form.failure.status < 500

  return (
    <Card testID="correction-form">
      <AppText variant="subtitle" accessibilityRole="header">
        {t('correction.formTitle')}
      </AppText>
      <AppText color="textMuted">{t('correction.formBody')}</AppText>
      {TEXT_FIELDS.map(f => field(f))}
      {(['gender', 'bloodGroup'] as const).map(name => (
        <View key={name} style={s.field}>
          <AppText variant="caption" color="textMuted">
            {t(`field.${name}`)}
          </AppText>
          <View style={s.chips} accessibilityRole="radiogroup">
            {CHOICE_FIELDS[name].map(option => (
              <StatusChip
                key={option}
                testID={`correction-${name}-${option}`}
                tone="info"
                label={name === 'gender' ? t(`gender.${option}`) : option === 'unknown' ? t('bloodUnknown') : option}
                selected={form.values[name] === option}
                onPress={() => form.set(name, option)}
              />
            ))}
          </View>
        </View>
      ))}
      <AppText variant="caption" color="textMuted">
        {t('field.address')}
      </AppText>
      {ADDRESS_PARTS.map(k => field(`address.${k}`, t(`address.${k}`)))}
      {field('note', t('correction.note', { max: NOTE_MAX }))}
      {form.failure ? (
        <Banner tone="danger" testID="correction-error">
          {`${t(errorMessageKey(form.failure))} ${t('correction.kept')}`}
        </Banner>
      ) : null}
      <Button
        testID="correction-submit"
        label={t(form.failure && !refusedForGood ? 'common:retry' : 'correction.submit')}
        busy={form.saving}
        onPress={() => void form.submit()}
      />
    </Card>
  )
}

// One past request: when, the school's answer, each change as "from → to", and the notes
function PastRequest({ request: c }: { request: Correction }) {
  const { t } = useTranslation('profile')
  const s = useStyles()
  const show = (field: string, v: unknown): string => {
    if (v && typeof v === 'object') return Object.values(v).filter(Boolean).join(', ') || t('notRecorded')
    if (v === null || v === undefined || v === '') return t('notRecorded')
    if (field === 'dateOfBirth') return formatDate(String(v))
    if (field === 'gender') return t(`gender.${String(v)}`, String(v))
    return String(v)
  }
  return (
    <Card testID={`correction-${c.requestId}`}>
      <View style={s.head}>
        <AppText style={s.grow}>{formatDate(c.createdAt)}</AppText>
        <StatusChip
          testID={`correction-status-${c.requestId}`}
          tone={TONE[c.status]}
          label={t(`correction.status.${c.status}`)}
        />
      </View>
      {Object.entries(c.changes ?? {}).map(([f, change]) => (
        <AppText key={f}>
          {t('correction.change', {
            label: t(`field.${f}`, f),
            from: show(f, change.from),
            to: show(f, change.to),
          })}
        </AppText>
      ))}
      {c.note ? <AppText color="textMuted">{t('correction.yourNote', { note: c.note })}</AppText> : null}
      {c.decisionNote ? <AppText>{t('correction.schoolNote', { note: c.decisionNote })}</AppText> : null}
    </Card>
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
  head: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  grow: { flex: 1 },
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
  invalid: { borderColor: t.colors.danger },
}))
