// One student in the register with the four status choices.
import { memo } from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { makeStyles } from '@/shared/theme'
import { AppText, StatusChip, type Tone } from '@/shared/ui'
import { STATUSES, type AttendanceStatus, type RegisterStudent } from '../api'

const tone: Record<AttendanceStatus, Tone> = { present: 'success', absent: 'danger', late: 'warning', leave: 'info' }

type Props = { student: RegisterStudent; status: AttendanceStatus; onChange: (id: string, s: AttendanceStatus) => void }

export const MarkRow = memo(function MarkRow({ student, status, onChange }: Props) {
  const { t } = useTranslation('attendance')
  const s = useStyles()
  return (
    <View style={s.row}>
      <AppText variant="subtitle">
        {student.rollNumber}. {student.displayName}
      </AppText>
      <View style={s.choices} accessibilityRole="radiogroup" accessibilityLabel={student.displayName}>
        {STATUSES.map(st => (
          <StatusChip
            key={st}
            testID={`mark-${student.studentId}-${st}`}
            tone={tone[st]}
            label={t(st)}
            selected={st === status}
            accessibilityLabel={t('markAs', { name: student.displayName, status: t(st) })}
            onPress={() => onChange(student.studentId, st)}
          />
        ))}
      </View>
    </View>
  )
})

const useStyles = makeStyles(t => ({
  row: {
    flex: 1,
    gap: t.spacing.sm,
    padding: t.spacing.md,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.md,
    borderWidth: 1,
    borderColor: t.colors.border,
  },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
}))
