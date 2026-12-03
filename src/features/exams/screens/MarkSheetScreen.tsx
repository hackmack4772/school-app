// Enter one paper's marks for one group: a big number box (0..max, steps of 0.5) or an absence chip per student,
// Save (works offline) and Submit; read-only once submitted or verified.
import { memo, useCallback } from 'react'
import { FlatList, TextInput, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { formatDate, formatNumber } from '@/shared/i18n'
import { useCurrentContext } from '@/shared/permissions'
import { makeStyles, useTheme } from '@/shared/theme'
import { AppText, Banner, Button, ErrorState, LoadingSkeleton, Screen, StatusChip } from '@/shared/ui'
import { ABSENCES, type Absence, type MarkSheet, type SheetStudent } from '../api'
import { marksErrorKey, useMarkEntry, useMarkSheet, useSheetActions, useSheetOutbox } from '../hooks'
import { statusTone } from './MyMarksScreen'

const NO_STUDENTS: SheetStudent[] = []

export function MarkSheetScreen({ paperId, groupId }: { paperId: string; groupId: string }) {
  const { t } = useTranslation('exams')
  const s = useStyles()
  const schoolId = useCurrentContext().current?.schoolId ?? null
  const query = useMarkSheet(schoolId, paperId, groupId)
  const box = useSheetOutbox(paperId, groupId)
  const max = query.data?.paper.maxMarks ?? 0
  const entry = useMarkEntry(query.data?.students ?? NO_STUDENTS, box.pending, max)
  const actions = useSheetActions(schoolId, paperId, groupId, !!box.pending)
  const editable = !!query.data?.canEdit && query.data.sheet.status === 'open'
  const error = actions.error

  const renderItem = useCallback(
    ({ item }: { item: SheetStudent }) => (
      <MarkEntryRow
        student={item}
        entry={entry.entryOf(item.studentId)}
        error={entry.errors[item.studentId] ?? null}
        missing={
          error?.missing.includes(item.studentId) ? (error.key === 'exams:incomplete' ? 'missing' : 'checkRow') : null
        }
        max={max}
        editable={editable}
        onText={entry.setText}
        onAbsence={entry.toggleAbsence}
      />
    ),
    [entry, error, max, editable],
  )

  if (query.isPending) return <LoadingSkeleton lines={6} />
  if (!query.data) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />
  const label = `${t('myMarks')} · ${query.data.paper.subjectName}`

  return (
    <Screen
      scroll={false}
      padded={false}
      footer={
        editable ? (
          <View style={s.buttons}>
            <View style={s.flex}>
              <Button
                testID="marks-save"
                kind="secondary"
                label={t('common:save')}
                busy={actions.busy === 'save'}
                disabled={entry.invalid || !!actions.busy}
                onPress={() => void actions.save(entry.inputs, label)}
              />
            </View>
            <View style={s.flex}>
              <Button
                testID="marks-submit"
                label={t('submit')}
                busy={actions.busy === 'submit'}
                disabled={entry.invalid || !!actions.busy}
                onPress={() => void actions.submit(entry.inputs, label)}
              />
            </View>
          </View>
        ) : undefined
      }
    >
      <FlatList
        data={query.data.students}
        keyExtractor={st => st.studentId}
        renderItem={renderItem}
        contentContainerStyle={s.list}
        keyboardShouldPersistTaps="handled"
        ItemSeparatorComponent={() => <View style={s.gap} />}
        ListHeaderComponent={
          <SheetHeader
            data={query.data}
            entered={entry.entered}
            editable={editable}
            pending={!!box.pending}
            errorKey={actions.error?.key ?? (box.failed ? marksErrorKey(box.failed) : null)}
          />
        }
      />
    </Screen>
  )
}

type HeaderProps = { data: MarkSheet; entered: number; editable: boolean; pending: boolean; errorKey: string | null }

function SheetHeader({ data, entered, editable, pending, errorKey }: HeaderProps) {
  const { t } = useTranslation('exams')
  const s = useStyles()
  const { sheet, paper } = data
  // Who submitted / verified it, when known
  const by = sheet.verifiedBy
    ? t('verifiedBy', { name: sheet.verifiedBy.displayName })
    : sheet.submittedBy && sheet.status !== 'open'
      ? t('submittedBy', { name: sheet.submittedBy.displayName })
      : null
  return (
    <View style={s.header}>
      <AppText variant="title" accessibilityRole="header">
        {`${paper.subjectName} · ${sheet.groupName}`}
      </AppText>
      <AppText color="textMuted">{`${paper.examName} · ${paper.gradeName}`}</AppText>
      <View style={s.chips}>
        <StatusChip testID="sheet-status" tone={statusTone[sheet.status]} label={t(`status.${sheet.status}`)} />
        <StatusChip label={t('maxPass', { max: formatNumber(paper.maxMarks), pass: formatNumber(paper.passMarks) })} />
      </View>
      <AppText color="textMuted" testID="sheet-progress">
        {t('progress', { entered: formatNumber(entered), total: formatNumber(data.students.length) })}
      </AppText>
      <AppText color="textMuted">
        {t('window', { from: formatDate(paper.marksFrom), to: formatDate(paper.marksUntil) })}
      </AppText>
      {by && (
        <AppText color="textMuted" testID="sheet-by">
          {by}
        </AppText>
      )}
      {sheet.status === 'open' && sheet.reason && (
        <Banner testID="sheet-reason" tone="warning">
          {t('sentBack', { reason: sheet.reason })}
        </Banner>
      )}
      {!editable && (
        <Banner testID="sheet-readonly" tone="neutral">
          {t(sheet.status === 'open' ? 'cannotEdit' : `readOnly.${sheet.status}`)}
        </Banner>
      )}
      {pending && (
        <Banner testID="sheet-pending" tone="warning">
          {t('pending')}
        </Banner>
      )}
      {errorKey && (
        <Banner testID="sheet-error" tone="danger">
          {t(errorKey)}
        </Banner>
      )}
    </View>
  )
}

type RowProps = {
  student: SheetStudent
  entry: { text: string; absence: Absence | null }
  error: string | null
  missing: string | null // label key when the server flagged this row
  max: number
  editable: boolean
  onText: (id: string, text: string) => void
  onAbsence: (id: string, a: Absence) => void
}

const MarkEntryRow = memo(function MarkEntryRow({
  student,
  entry,
  error,
  missing,
  max,
  editable,
  onText,
  onAbsence,
}: RowProps) {
  const { t } = useTranslation('exams')
  const s = useStyles()
  const theme = useTheme()
  const id = student.studentId
  return (
    <View testID={`row-${id}`} style={[s.row, (missing || error) && s.rowInvalid]}>
      <View style={s.name}>
        <AppText variant="subtitle">{student.displayName}</AppText>
        {student.admissionNo ? (
          <AppText variant="caption" color="textMuted">
            {student.admissionNo}
          </AppText>
        ) : null}
      </View>
      {editable ? (
        <View style={s.entry}>
          <TextInput
            testID={`marks-${id}`}
            accessibilityLabel={t('marksFor', { name: student.displayName, max: formatNumber(max) })}
            placeholder={t('marksPlaceholder', { max: formatNumber(max) })}
            placeholderTextColor={theme.colors.textMuted}
            keyboardType="decimal-pad"
            value={entry.text}
            editable={!entry.absence}
            onChangeText={v => onText(id, v)}
            style={[s.input, error ? s.inputInvalid : null]}
          />
          <View
            style={s.chips}
            accessibilityRole="radiogroup"
            accessibilityLabel={t('absenceFor', { name: student.displayName })}
          >
            {ABSENCES.map(a => (
              <StatusChip
                key={a}
                testID={`absence-${id}-${a}`}
                tone={a === 'EX' ? 'neutral' : 'warning'}
                label={a}
                accessibilityLabel={t(`absence.${a}`)}
                selected={entry.absence === a}
                onPress={() => onAbsence(id, a)}
              />
            ))}
          </View>
        </View>
      ) : (
        <AppText variant="title" testID={`value-${id}`}>
          {entry.absence ? t(`absence.${entry.absence}`) : entry.text ? `${entry.text} / ${formatNumber(max)}` : '–'}
        </AppText>
      )}
      {error ? (
        <AppText variant="caption" color="danger" testID={`marks-${id}-error`}>
          {t(error, { max: formatNumber(max) })}
        </AppText>
      ) : missing ? (
        <AppText variant="caption" color="danger" testID={`marks-${id}-missing`}>
          {t(missing)}
        </AppText>
      ) : null}
    </View>
  )
})

const useStyles = makeStyles(t => ({
  list: { padding: t.spacing.lg, width: '100%', maxWidth: t.layout.maxContentWidth, alignSelf: 'center' },
  gap: { height: t.spacing.md },
  header: { gap: t.spacing.sm, marginBottom: t.spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  buttons: { flexDirection: 'row', gap: t.spacing.md },
  flex: { flex: 1 },
  row: {
    gap: t.spacing.sm,
    padding: t.spacing.md,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.md,
    borderWidth: 1,
    borderColor: t.colors.border,
  },
  rowInvalid: { borderColor: t.colors.danger },
  name: { gap: t.spacing.xs },
  entry: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.spacing.md },
  // Big box so marks are easy to type and read back
  input: {
    ...t.typography.title,
    minWidth: t.touch.min * 2.5,
    minHeight: t.touch.min + t.spacing.md,
    paddingHorizontal: t.spacing.md,
    color: t.colors.text,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.border,
    borderRadius: t.radius.md,
    textAlign: 'center',
  },
  inputInvalid: { borderColor: t.colors.danger },
}))
