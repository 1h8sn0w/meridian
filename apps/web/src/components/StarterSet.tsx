import { useEffect, useMemo, useRef, useState } from 'react'
import { usePowerSync, useStatus } from '@powersync/react'
import type { CommonPowerSyncDatabase } from '@powersync/web'
import type { Rest } from '../lib/rest'
import type { Meal } from '@meridian/core'
import { Package } from '@phosphor-icons/react'
import { useAuth } from '../lib/auth'
import { seedStarterMeals } from '../lib/data/mutations'
import type { Failure } from '../lib/messages'
import { useSyncState } from '../lib/powersync/provider'
import {
  autoSeed,
  claimStarterSet,
  fetchStarterMeals,
  loadStarterPhotos,
  markSeeded,
  missingStarterMeals,
  rememberSeeded,
  seededHere,
  starterStatus,
} from '../lib/starter-set'
import type { SeedSteps, StarterFetch } from '../lib/starter-set'
import { useMessages } from '../lib/i18n/use-messages'
import { Button, ErrorText, Hint, InfoText } from './ui'

function seedSteps(
  db: CommonPowerSyncDatabase,
  rest: Rest,
  familyId: string,
  signal: AbortSignal,
): SeedSteps {
  return {
    cancelled: () => signal.aborted,
    seededHere: () => seededHere(familyId),
    rememberSeeded: () => rememberSeeded(familyId),
    firstSync: () => db.waitForFirstSync(signal),
    status: () => starterStatus(rest),
    poolHasMeals: async () =>
      (await db.getOptional(
        'SELECT 1 FROM meal WHERE deleted_at IS NULL LIMIT 1',
      )) !== null,
    fetchMeals: () => fetchStarterMeals(rest),
    write: async (meals) =>
      seedStarterMeals(db, familyId, meals, await loadStarterPhotos(meals)),
    claim: () => claimStarterSet(rest),
  }
}

export function StarterSeed() {
  const { familyId, rest } = useAuth()
  const { db } = useSyncState()

  useEffect(() => {
    if (!db || !familyId) return
    const stop = new AbortController()
    autoSeed(seedSteps(db, rest, familyId, stop.signal)).catch(
      (error: unknown) => console.error(error),
    )
    return () => stop.abort()
  }, [db, familyId, rest])

  return null
}

export function StarterOffer({
  familyId,
  meals,
}: {
  familyId: string
  meals: ReadonlyArray<Meal>
}) {
  const db = usePowerSync()
  const t = useMessages().starter
  const { hasSynced } = useStatus()
  const { rest } = useAuth()
  const [set, setSet] = useState<StarterFetch | null>(null)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [added, setAdded] = useState<number | null>(null)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  useEffect(() => {
    if (!hasSynced) return
    let cancelled = false
    fetchStarterMeals(rest).then(
      (result) => {
        if (!cancelled) setSet(result)
      },
      (error: unknown) => console.error(error),
    )
    return () => {
      cancelled = true
    }
  }, [hasSynced, rest])

  const missing = useMemo(
    () =>
      set?.ok
        ? missingStarterMeals(
            familyId,
            set.value,
            new Set(meals.map((meal) => meal.id)),
          )
        : [],
    [familyId, meals, set],
  )

  if (!hasSynced || !set) return null
  if (!set.ok)
    return 'broken' in set ? <ErrorText failure={set.failure} /> : null
  if (!missing.length && added === null) return null

  const add = async () => {
    setBusy(true)
    setFailure(null)
    setAdded(null)
    try {
      const photos = await loadStarterPhotos(missing)
      setAdded(await seedStarterMeals(db, familyId, set.value, photos))
      await markSeeded({
        cancelled: () => !alive.current,
        claim: () => claimStarterSet(rest),
        rememberSeeded: () => rememberSeeded(familyId),
      })
    } catch (cause) {
      setFailure({
        text: t.failed,
        detail: String(cause),
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-3">
      {missing.length ? (
        <>
          <Button block disabled={busy} onClick={() => void add()}>
            <Package aria-hidden size={18} />
            {t.add}
          </Button>
          <Hint>{meals.length ? t.missing(missing.length) : t.offer}</Hint>
        </>
      ) : null}
      {failure ? <ErrorText failure={failure} /> : null}
      {added !== null && !missing.length ? (
        <InfoText>{added ? t.added(added) : t.allThere}</InfoText>
      ) : null}
    </div>
  )
}
