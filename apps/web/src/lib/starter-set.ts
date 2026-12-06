import { parseStarterSet, starterMealId } from '@meridian/core'
import type { StarterMeal } from '@meridian/core'
import type { Rest } from './rest.ts'
import { messages } from './i18n/locale.ts'
import { rpcFailure } from './messages.ts'
import type { Failure, Outcome } from './messages.ts'

export type StarterStatus = 'none' | 'pending' | 'seeded'

export async function starterStatus(
  rest: Rest,
): Promise<Outcome<StarterStatus>> {
  const { data, error } = await rest.rpc('starter_set_status')
  if (error) return { ok: false, failure: rpcFailure(error) }
  return { ok: true, value: data as StarterStatus }
}

export type StarterFetch =
  Outcome<Array<StarterMeal>> | { ok: false; failure: Failure; broken: true }

async function loadStarterMeals(rest: Rest): Promise<StarterFetch> {
  const { data, error } = await rest.rpc('starter_set')
  if (error) return { ok: false, failure: rpcFailure(error) }
  if (data === null) return { ok: true, value: [] }
  const parsed = parseStarterSet(data)
  if (!parsed.ok) {
    return {
      ok: false,
      broken: true,
      failure: {
        text: messages().starter.broken,
        detail: parsed.error,
      },
    }
  }
  return { ok: true, value: parsed.set.meals }
}

let loaded: Promise<StarterFetch> | null = null

export function fetchStarterMeals(rest: Rest): Promise<StarterFetch> {
  loaded ??= loadStarterMeals(rest).then(
    (result) => {
      if (!result.ok) loaded = null
      return result
    },
    (cause: unknown) => {
      loaded = null
      throw cause
    },
  )
  return loaded
}

export async function claimStarterSet(rest: Rest): Promise<Outcome<boolean>> {
  const { data, error } = await rest.rpc('claim_starter_set')
  if (error) return { ok: false, failure: rpcFailure(error) }
  return { ok: true, value: data === true }
}

export function missingStarterMeals(
  familyId: string,
  meals: ReadonlyArray<StarterMeal>,
  liveIds: ReadonlySet<string>,
): Array<StarterMeal> {
  return meals.filter((meal) => !liveIds.has(starterMealId(familyId, meal.key)))
}

async function photoDataUrl(response: Response): Promise<string | null> {
  const type = response.headers.get('content-type') ?? ''
  if (!response.ok || !type.startsWith('image/')) return null
  const bytes = new Uint8Array(await response.arrayBuffer())
  let binary = ''
  for (let at = 0; at < bytes.length; at += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000))
  }
  return 'data:' + type.split(';')[0] + ';base64,' + btoa(binary)
}

export async function loadStarterPhotos(
  meals: ReadonlyArray<StarterMeal>,
  load: (path: string) => Promise<Response> = (path) => fetch(path),
): Promise<Map<string, string>> {
  const paths = new Set(meals.flatMap((meal) => meal.recipe?.photoPath ?? []))
  const photos = new Map<string, string>()
  await Promise.all(
    [...paths].map(async (path) => {
      const url = await load(path)
        .then(photoDataUrl)
        .catch((cause: unknown) => {
          console.error(path, cause)
          return null
        })
      if (url) photos.set(path, url)
    }),
  )
  return photos
}

export type SeedSteps = {
  cancelled: () => boolean
  seededHere: () => boolean
  rememberSeeded: () => void
  firstSync: () => Promise<void>
  status: () => Promise<Outcome<StarterStatus>>
  poolHasMeals: () => Promise<boolean>
  fetchMeals: () => Promise<StarterFetch>
  write: (meals: ReadonlyArray<StarterMeal>) => Promise<number>
  claim: () => Promise<Outcome<boolean>>
}

export async function markSeeded(
  steps: Pick<SeedSteps, 'cancelled' | 'claim' | 'rememberSeeded'>,
): Promise<void> {
  if (steps.cancelled()) return
  const claim = await steps.claim()
  if (claim.ok) steps.rememberSeeded()
}

export async function autoSeed(steps: SeedSteps): Promise<void> {
  if (steps.seededHere()) return
  await steps.firstSync()
  if (steps.cancelled()) return
  const status = await steps.status()
  if (steps.cancelled() || !status.ok || status.value === 'none') return
  if (status.value === 'seeded') return steps.rememberSeeded()

  const hasMeals = await steps.poolHasMeals()
  if (steps.cancelled()) return
  if (hasMeals) return markSeeded(steps)

  const meals = await steps.fetchMeals()
  if (steps.cancelled()) return
  if (!meals.ok) {
    console.error(meals.failure.text, meals.failure.detail ?? '')
    return
  }
  if (!meals.value.length) return
  await steps.write(meals.value)
  await markSeeded(steps)
}

const seededKey = (familyId: string) => 'meridian.starter-seeded.' + familyId

export const seededHere = (familyId: string): boolean =>
  window.localStorage.getItem(seededKey(familyId)) !== null

export const rememberSeeded = (familyId: string): void =>
  window.localStorage.setItem(seededKey(familyId), '1')
