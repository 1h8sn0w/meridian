import { useEffect, useState, useSyncExternalStore } from 'react'
import { usePowerSync, useQuery, useStatus } from '@powersync/react'
import { ArrowsClockwise } from '@phosphor-icons/react'
import { rejectionFailure, syncFailure } from '../lib/messages'
import type { Failure } from '../lib/messages'
import { useSyncState } from '../lib/powersync/provider'
import { SYNCED_TABLES } from '../lib/powersync/schema'
import type { SyncEvent } from '../lib/powersync/sync-log'
import type { Messages } from '../lib/i18n/uk'
import { LocalDbPending } from './RequireLocalDb'
import { Button, ErrorText, Hint, Panel } from './ui'
import { intlLocale } from '../lib/i18n/locale'
import { useMessages } from '../lib/i18n/use-messages'

const REJECTED_SHOWN = 5

function formatTime(date: Date, withSeconds = false): string {
  return new Intl.DateTimeFormat(intlLocale(), {
    hour: '2-digit',
    minute: '2-digit',
    second: withSeconds ? '2-digit' : undefined,
  }).format(date)
}

function subscribeOnline(listener: () => void): () => void {
  window.addEventListener('online', listener)
  window.addEventListener('offline', listener)
  return () => {
    window.removeEventListener('online', listener)
    window.removeEventListener('offline', listener)
  }
}

function useOnline(): boolean {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine)
}

function Row({
  label,
  value,
  alert = false,
}: {
  label: string
  value: string
  alert?: boolean
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line py-1.5 last:border-b-0 last:pb-0">
      <span className="text-sm text-muted">{label}</span>
      <span className={alert ? 'text-sm text-warning' : 'text-sm'}>
        {value}
      </span>
    </div>
  )
}

function statusFailures(status: {
  downloadError?: Error
  uploadError?: Error
}): { download: Failure | null; upload: Failure | null } {
  const online = navigator.onLine
  const download = status.downloadError
    ? syncFailure(status.downloadError, { direction: 'download', online })
    : null
  const upload = status.uploadError
    ? syncFailure(status.uploadError, { direction: 'upload', online })
    : null
  return {
    download,
    upload: upload && upload.text === download?.text ? null : upload,
  }
}

export function SyncPanel() {
  const { db, failure } = useSyncState()
  const t = useMessages().sync

  if (failure) {
    return (
      <Panel title={t.title}>
        <LocalDbPending />
      </Panel>
    )
  }

  if (!db) {
    return (
      <Panel title={t.title}>
        <LocalDbPending />
      </Panel>
    )
  }

  return <SyncDetails />
}

function SyncDetails() {
  const db = usePowerSync()
  const messages = useMessages()
  const t = messages.sync
  const retry = messages.common.retry
  const status = useStatus()
  const { connectFailure, retryConnect, rejected, dismissRejected, log } =
    useSyncState()
  const online = useOnline()
  const [pending, setPending] = useState<number | null>(null)
  const [requestedAt, setRequestedAt] = useState<Date | null>(null)

  useEffect(() => {
    let stale = false
    void db.getUploadQueueStats().then((stats) => {
      if (!stale) setPending(stats.count)
    })
    return () => {
      stale = true
    }
  }, [db, status])

  const { data: counts } = useQuery<{ table_name: string; rows: number }>(
    SYNCED_TABLES.map(
      (table) =>
        `SELECT '${table}' AS table_name, count(*) AS rows FROM ${table}`,
    ).join(' UNION ALL '),
  )
  const stored = counts.reduce((sum, row) => sum + row.rows, 0)

  const shownFrom = Math.max(0, rejected.length - REJECTED_SHOWN)
  const failures = statusFailures(status)
  const failing = connectFailure ?? failures.download
  const state = failing
    ? t.error
    : status.connected
      ? t.online
      : status.connecting
        ? t.connecting
        : t.offline
  const syncing =
    requestedAt !== null &&
    failing === null &&
    !(
      status.connected &&
      status.lastSyncedAt !== undefined &&
      status.lastSyncedAt >= requestedAt
    )

  return (
    <Panel title={t.title}>
      <div className="mb-2">
        <Row label={t.state} value={state} alert={failing !== null} />
        <Row
          label={t.lastSynced}
          value={
            status.lastSyncedAt ? formatTime(status.lastSyncedAt) : t.never
          }
        />
        <Row label={t.stored} value={String(stored)} />
        {pending !== null && pending > 0 ? (
          <Row label={t.pending} value={String(pending)} />
        ) : null}
      </div>
      {connectFailure ? null : (
        <div className="mb-3.5">
          <Button
            block
            disabled={!online || syncing}
            onClick={() => {
              setRequestedAt(new Date())
              retryConnect()
            }}
          >
            <ArrowsClockwise
              aria-hidden
              size={18}
              weight="bold"
              className={syncing ? 'motion-safe:animate-spin' : ''}
            />
            {syncing ? t.syncing : t.syncNow}
          </Button>
          {online ? null : (
            <p className="m-0 mt-2 text-xs text-subtle">{t.syncNowOffline}</p>
          )}
        </div>
      )}
      {connectFailure ? (
        <div className="mb-3.5">
          <ErrorText failure={connectFailure} />
          <div className="mt-3">
            <Button block onClick={retryConnect}>
              {retry}
            </Button>
          </div>
        </div>
      ) : null}
      {rejected.length ? (
        <div className="mb-3.5">
          <p className="m-0 text-sm text-warning">
            {t.rejected(rejected.length)}
          </p>
          {rejected.slice(shownFrom).map((rejection, i) => (
            <ErrorText
              key={shownFrom + i}
              failure={rejectionFailure(rejection)}
            />
          ))}
          <div className="mt-3">
            <Button onClick={dismissRejected}>{t.understood}</Button>
          </div>
        </div>
      ) : null}
      {!connectFailure && (failures.download || failures.upload) ? (
        <div className="mb-3.5">
          {failures.download ? <ErrorText failure={failures.download} /> : null}
          {failures.upload ? <ErrorText failure={failures.upload} /> : null}
          <p className="m-0 mt-2 text-xs text-subtle">{t.retrying}</p>
        </div>
      ) : null}
      <details className="mb-3.5">
        <summary className="cursor-pointer text-sm text-muted">
          {t.log(log.length)}
        </summary>
        {log.length ? (
          <ol className="m-0 mt-2 list-none p-0">
            {log.map((event, i) => (
              <li
                key={log.length - i}
                className="flex gap-3 border-b border-line py-1.5 text-sm last:border-b-0"
              >
                <span className="font-mono text-xs leading-5 tabular-nums text-muted">
                  {formatTime(event.at, true)}
                </span>
                <span>{eventText(event, t.event)}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="m-0 mt-2 text-xs text-subtle">{t.logEmpty}</p>
        )}
      </details>
      <Hint>{t.hint}</Hint>
    </Panel>
  )
}

function eventText(event: SyncEvent, t: Messages['sync']['event']): string {
  switch (event.kind) {
    case 'connected':
    case 'disconnected':
      return t[event.kind]
    case 'received':
      return t.received(event.records)
    case 'sent':
      return t.sent(event.changes)
    case 'failed':
    case 'rejected':
      return event.failure.text
  }
}
