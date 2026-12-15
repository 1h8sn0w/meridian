import { syncFailure } from '../messages.ts'
import type { Failure } from '../messages.ts'

export const SYNC_LOG_LIMIT = 50

export type SyncEvent = { at: Date } & (
  | { kind: 'connected' | 'disconnected' }
  | { kind: 'received'; records: number | null }
  | { kind: 'sent'; changes: number }
  | { kind: 'failed' | 'rejected'; failure: Failure }
)

export type SyncSnapshot = {
  connected: boolean
  lastSyncedAt?: Date
  downloadError?: Error
  uploadError?: Error
  downloadProgress: { downloadedOperations: number } | null
}

export function statusEvents(
  previous: SyncSnapshot,
  next: SyncSnapshot,
  at: Date,
  online: boolean,
): Array<SyncEvent> {
  const events: Array<SyncEvent> = []
  if (next.connected !== previous.connected) {
    events.push({ at, kind: next.connected ? 'connected' : 'disconnected' })
  }
  if (
    next.connected &&
    next.lastSyncedAt &&
    next.lastSyncedAt.getTime() !== previous.lastSyncedAt?.getTime()
  ) {
    const records = previous.downloadProgress?.downloadedOperations ?? 0
    events.push({ at, kind: 'received', records: records || null })
  }
  for (const [error, before, direction] of [
    [next.downloadError, previous.downloadError, 'download'],
    [next.uploadError, previous.uploadError, 'upload'],
  ] as const) {
    if (!error || error === before) continue
    const failure = syncFailure(error, { direction, online })
    if (failure) events.push({ at, kind: 'failed', failure })
  }
  return events
}

export function withEvents(
  log: ReadonlyArray<SyncEvent>,
  events: ReadonlyArray<SyncEvent>,
): ReadonlyArray<SyncEvent> {
  if (!events.length) return log
  return [...events].reverse().concat(log).slice(0, SYNC_LOG_LIMIT)
}
