// Consent for one child: each purpose with its notice, the current answer, give / refuse / withdraw, and the history.
import { useState } from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { errorMessageKey, isRetryable } from '@/shared/api'
import { formatDate } from '@/shared/i18n'
import { OfflineBanner } from '@/shared/offline'
import { makeStyles } from '@/shared/theme'
import {
  AppText,
  Banner,
  Button,
  Card,
  ConfirmSheet,
  ErrorState,
  LoadingSkeleton,
  Screen,
  StatusChip,
  type Tone,
} from '@/shared/ui'
import type { ConsentRecord, ConsentState } from '../api'
import { useConsentAnswer, useConsents, type ConsentTry } from '../hooks'

const TONE: Record<ConsentState, Tone> = { given: 'success', refused: 'danger', withdrawn: 'warning', none: 'neutral' }

export function ConsentScreen({ studentId }: { studentId: string }) {
  const { t, i18n } = useTranslation('profile')
  const s = useStyles()
  const query = useConsents(studentId)
  const { answer, busy, failed } = useConsentAnswer(studentId)
  const [notice, setNotice] = useState<string | null>(null) // the purpose whose notice is open
  const [history, setHistory] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<ConsentTry | null>(null)
  const name = (purpose: string) => t(`consent.purpose.${purpose}`, purpose)
  const when = (r: ConsentRecord) => formatDate(r.recordedAt, { dateStyle: 'medium', timeStyle: 'short' })

  if (query.isPending) return <LoadingSkeleton lines={6} />
  if (!query.data) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />
  const view = query.data

  return (
    <Screen refreshing={query.isRefetching} onRefresh={() => void query.refetch()}>
      <OfflineBanner />
      {view.canAnswer ? null : <Banner testID="consent-read-only">{t('consent.readOnly')}</Banner>}
      {view.purposes.map(p => {
        const n = view.notices.find(x => x.purpose === p.purpose)
        const ask = (state: ConsentTry['state']) =>
          n && setConfirm({ purpose: p.purpose, state, noticeVersion: n.version })
        return (
          <Card key={p.purpose} testID={`consent-${p.purpose}`}>
            <View style={s.head}>
              <AppText variant="subtitle" accessibilityRole="header" style={s.grow}>
                {name(p.purpose)}
              </AppText>
              <StatusChip
                testID={`consent-state-${p.purpose}`}
                tone={TONE[p.state]}
                label={t(`consent.state.${p.state}`)}
              />
            </View>
            {p.current ? (
              <AppText variant="caption" color="textMuted">
                {t('consent.answeredBy', {
                  name: p.current.guardian.displayName,
                  date: when(p.current),
                  method: t(`consent.method.${p.current.method}`),
                })}
              </AppText>
            ) : null}
            {n ? (
              <Button
                kind="secondary"
                testID={`consent-notice-${p.purpose}`}
                label={t(notice === p.purpose ? 'consent.hideNotice' : 'consent.readNotice')}
                onPress={() => setNotice(notice === p.purpose ? null : p.purpose)}
              />
            ) : null}
            {n && notice === p.purpose ? (
              <View testID={`consent-notice-text-${p.purpose}`}>
                <AppText>{n.text[i18n.language] ?? n.text.en}</AppText>
                <AppText variant="caption" color="textMuted">
                  {t('consent.noticeVersion', { version: n.version })}
                </AppText>
              </View>
            ) : null}
            {failed?.purpose === p.purpose ? (
              <>
                <Banner tone="danger" testID={`consent-error-${p.purpose}`}>
                  {t(errorMessageKey(failed.error))}
                </Banner>
                {isRetryable(failed.error) ? (
                  <Button
                    kind="secondary"
                    testID={`consent-retry-${p.purpose}`}
                    label={t('common:retry')}
                    onPress={() => void answer(failed)}
                  />
                ) : null}
              </>
            ) : null}
            {view.canAnswer && n && p.state === 'given' ? (
              <Button
                kind="danger"
                testID={`consent-withdraw-${p.purpose}`}
                label={t('consent.action.withdrawn')}
                busy={busy === p.purpose}
                onPress={() => ask('withdrawn')}
              />
            ) : null}
            {view.canAnswer && n && p.state !== 'given' ? (
              <Button
                testID={`consent-give-${p.purpose}`}
                label={t('consent.action.given')}
                busy={busy === p.purpose}
                onPress={() => ask('given')}
              />
            ) : null}
            {view.canAnswer && n && (p.state === 'none' || p.state === 'withdrawn') ? (
              <Button
                kind="secondary"
                testID={`consent-refuse-${p.purpose}`}
                label={t('consent.action.refused')}
                disabled={busy === p.purpose}
                onPress={() => ask('refused')}
              />
            ) : null}
            {p.history.length ? (
              <Button
                kind="secondary"
                testID={`consent-history-${p.purpose}`}
                label={t(history === p.purpose ? 'consent.hideHistory' : 'consent.history', {
                  n: p.history.length,
                })}
                onPress={() => setHistory(history === p.purpose ? null : p.purpose)}
              />
            ) : null}
            {history === p.purpose
              ? p.history.map(r => (
                  <View key={r.recordId} style={s.head} testID={`consent-record-${r.recordId}`}>
                    <AppText variant="caption" color="textMuted" style={s.grow}>
                      {t('consent.historyRow', {
                        name: r.guardian.displayName,
                        date: when(r),
                        method: t(`consent.method.${r.method}`),
                        version: r.noticeVersion,
                      })}
                    </AppText>
                    <StatusChip tone={TONE[r.state]} label={t(`consent.state.${r.state}`)} />
                  </View>
                ))
              : null}
          </Card>
        )
      })}
      <ConfirmSheet
        visible={!!confirm}
        title={confirm ? t(`consent.confirmTitle.${confirm.state}`) : ''}
        message={confirm ? t(`consent.confirmBody.${confirm.state}`, { purpose: name(confirm.purpose) }) : ''}
        onCancel={() => setConfirm(null)}
        actions={[
          {
            label: confirm ? t(`consent.confirmAction.${confirm.state}`) : '',
            kind: confirm?.state === 'given' ? 'primary' : 'danger',
            onPress: () => {
              setConfirm(null)
              if (confirm) void answer(confirm)
            },
          },
        ]}
      />
    </Screen>
  )
}

const useStyles = makeStyles(t => ({
  head: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  grow: { flex: 1 },
}))
