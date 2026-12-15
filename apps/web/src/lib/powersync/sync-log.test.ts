import { test } from 'node:test'
import assert from 'node:assert/strict'

import { SYNC_LOG_LIMIT, statusEvents, withEvents } from './sync-log.ts'
import type { SyncEvent, SyncSnapshot } from './sync-log.ts'

const at = new Date('2026-12-13T10:00:00Z')
const NOT_CONNECTED: SyncSnapshot = { connected: false, downloadProgress: null }

function kinds(events: ReadonlyArray<SyncEvent>): Array<string> {
  return events.map((event) => event.kind)
}

test('підключення й відключення — по одній події на зміну стану', () => {
  const online: SyncSnapshot = { ...NOT_CONNECTED, connected: true }
  assert.deepEqual(kinds(statusEvents(NOT_CONNECTED, online, at, true)), [
    'connected',
  ])
  assert.deepEqual(kinds(statusEvents(online, online, at, true)), [])
  assert.deepEqual(kinds(statusEvents(online, NOT_CONNECTED, at, true)), [
    'disconnected',
  ])
})

test('новий lastSyncedAt — отримання даних з кількістю записів завантаження перед ним', () => {
  const downloading: SyncSnapshot = {
    connected: true,
    downloadProgress: { downloadedOperations: 12 },
  }
  const synced: SyncSnapshot = {
    connected: true,
    lastSyncedAt: new Date('2026-12-13T09:59:59Z'),
    downloadProgress: null,
  }
  assert.deepEqual(statusEvents(downloading, synced, at, true), [
    { at, kind: 'received', records: 12 },
  ])
  assert.deepEqual(statusEvents(synced, { ...synced }, at, true), [])
  assert.deepEqual(
    statusEvents(
      synced,
      { ...synced, lastSyncedAt: new Date('2026-12-13T10:00:00Z') },
      at,
      true,
    ),
    [{ at, kind: 'received', records: null }],
  )
})

test('збережений lastSyncedAt, прочитаний до з’єднання, — не отримання даних', () => {
  const restored: SyncSnapshot = {
    ...NOT_CONNECTED,
    lastSyncedAt: new Date('2026-12-12T20:00:00Z'),
  }
  assert.deepEqual(statusEvents(NOT_CONNECTED, restored, at, true), [])
})

test('та сама помилка — одна подія; мережева помилка офлайн у журнал не йде', () => {
  const error = new Error('boom')
  const failing: SyncSnapshot = {
    connected: true,
    uploadError: error,
    downloadProgress: null,
  }
  const before: SyncSnapshot = { ...NOT_CONNECTED, connected: true }
  assert.deepEqual(kinds(statusEvents(before, failing, at, true)), ['failed'])
  assert.deepEqual(kinds(statusEvents(failing, { ...failing }, at, true)), [])
  const offline: SyncSnapshot = {
    ...before,
    downloadError: new Error('Failed to fetch'),
  }
  assert.deepEqual(kinds(statusEvents(before, offline, at, false)), [])
})

test(`журнал — новіші першими, не довший за ${SYNC_LOG_LIMIT}`, () => {
  const event = (n: number): SyncEvent => ({
    at: new Date(n),
    kind: 'sent',
    changes: n,
  })
  let log: ReadonlyArray<SyncEvent> = []
  for (let n = 1; n <= SYNC_LOG_LIMIT + 5; n += 2) {
    log = withEvents(log, [event(n), event(n + 1)])
  }
  assert.equal(log.length, SYNC_LOG_LIMIT)
  const order = log.map((e) => (e.kind === 'sent' ? e.changes : 0))
  assert.equal(order[0], SYNC_LOG_LIMIT + 6)
  assert.deepEqual(
    order,
    [...order].sort((a, b) => b - a),
  )
  assert.equal(withEvents(log, []), log)
})
