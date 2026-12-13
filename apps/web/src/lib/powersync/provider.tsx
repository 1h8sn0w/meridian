import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import { PowerSyncContext } from '@powersync/react'
import type { PowerSyncDatabase } from '@powersync/web'
import { useAuth } from '../auth'
import { getRest } from '../rest'
import { tokens } from '../token'
import { localDbFailure, rejectionFailure, syncFailure } from '../messages'
import type { Failure, LocalDbFailure } from '../messages'
import type { Rejection } from './connector'
import { statusEvents, withEvents } from './sync-log'
import type { SyncEvent, SyncSnapshot } from './sync-log'

type SyncState = {
  db: PowerSyncDatabase | null
  failure: LocalDbFailure | null
  connectFailure: Failure | null
  retryConnect: () => void
  rejected: ReadonlyArray<Rejection>
  dismissRejected: () => void
  log: ReadonlyArray<SyncEvent>
}

const SyncStateContext = createContext<SyncState>({
  db: null,
  failure: null,
  connectFailure: null,
  retryConnect: () => undefined,
  rejected: [],
  dismissRejected: () => undefined,
  log: [],
})

function openFailure(error: unknown): LocalDbFailure {
  return localDbFailure(error, {
    secure: window.isSecureContext,
    origin: window.location.origin,
  })
}

export function useSyncState(): SyncState {
  return useContext(SyncStateContext)
}

const SYNC_BASE = '/sync'

export function SyncProvider({ children }: { children: ReactNode }) {
  const { familyId } = useAuth()
  const [db, setDb] = useState<PowerSyncDatabase | null>(null)
  const [failure, setFailure] = useState<LocalDbFailure | null>(null)
  const [connectFailure, setConnectFailure] = useState<Failure | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [rejected, setRejected] = useState<ReadonlyArray<Rejection>>([])
  const [log, setLog] = useState<ReadonlyArray<SyncEvent>>([])

  const [shownFamilyId, setShownFamilyId] = useState(familyId)
  if (shownFamilyId !== familyId) {
    setShownFamilyId(familyId)
    setFailure(null)
    setConnectFailure(null)
    setRejected([])
    setLog([])
    if (!familyId) setDb(null)
  }

  const insecure = !window.isSecureContext
  const shownFailure =
    familyId && insecure ? openFailure(new Error('insecure context')) : failure

  useEffect(() => {
    if (!familyId || insecure) return

    const fail = (error: unknown) => setFailure(openFailure(error))

    const superseded = new AbortController()
    const isSuperseded = () => superseded.signal.aborted
    const record = (...events: Array<SyncEvent>) => {
      if (!isSuperseded()) setLog((list) => withEvents(list, events))
    }
    let stopWatching: (() => void) | undefined

    void (async () => {
      const loading = Promise.all([import('./db'), import('./connector')])
      let modules: Awaited<typeof loading>
      let opened: PowerSyncDatabase
      try {
        modules = await loading
        if (isSuperseded()) return
        opened = await modules[0].openPowerSync(familyId)
      } catch (error) {
        if (!isSuperseded()) fail(error)
        return
      }
      if (isSuperseded()) return
      setDb(opened)
      let seen: SyncSnapshot = opened.currentStatus
      stopWatching = opened.registerListener({
        statusChanged: (status) => {
          record(...statusEvents(seen, status, new Date(), navigator.onLine))
          seen = status
        },
      })

      const [{ connectPowerSync, disconnectPowerSync }, connectorModule] =
        modules
      const connector = connectorModule.createConnector(
        getRest(),
        tokens,
        window.location.origin + SYNC_BASE,
        (rejection) => {
          if (isSuperseded()) return
          setRejected((list) => [...list, rejection])
          record({
            at: new Date(),
            kind: 'rejected',
            failure: rejectionFailure(rejection),
          })
        },
        (changes) => record({ at: new Date(), kind: 'sent', changes }),
      )
      try {
        await connectPowerSync(connector)
      } catch (error) {
        if (!isSuperseded()) {
          const refused = syncFailure(error, {
            direction: 'connect',
            online: navigator.onLine,
          })
          setConnectFailure(refused)
          if (refused)
            record({ at: new Date(), kind: 'failed', failure: refused })
        }
        return
      }
      if (isSuperseded()) await disconnectPowerSync()
    })()

    return () => {
      superseded.abort()
      stopWatching?.()
      void import('./db').then(({ disconnectPowerSync }) =>
        disconnectPowerSync(),
      )
    }
  }, [attempt, familyId, insecure])

  const retryConnect = useCallback(() => {
    setFailure(null)
    setConnectFailure(null)
    setAttempt((n) => n + 1)
  }, [])
  const dismissRejected = useCallback(() => setRejected([]), [])

  return (
    <SyncStateContext.Provider
      value={{
        db,
        failure: shownFailure,
        connectFailure,
        retryConnect,
        rejected,
        dismissRejected,
        log,
      }}
    >
      <PowerSyncContext.Provider value={db as PowerSyncDatabase}>
        {children}
      </PowerSyncContext.Provider>
    </SyncStateContext.Provider>
  )
}
