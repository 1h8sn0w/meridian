import {
  addDays,
  poolForProfile,
  poolShortageFor,
  precedingMealIds,
  precedingWindow,
} from '@meridian/core'
import { useActiveProfile } from '../lib/active-profile'
import {
  useAntiRepeatDays,
  useMeals,
  usePrecedingSlots,
  useProfiles,
  useTastePrefs,
  useWeek,
} from '../lib/data/queries'
import { useRegenerateWeek } from './RegenerateWeek'

export function usePlanState({
  familyId,
  todayKey,
  onRegenerate,
}: {
  familyId: string
  todayKey: string
  onRegenerate?: () => void
}) {
  const profiles = useProfiles()
  const {
    profile,
    planOwnerId: ownerId,
    planOwner: owner,
    ownerCorridorApplies,
  } = useActiveProfile(profiles.data)
  const meals = useMeals(profile?.portion)
  const prefs = useTastePrefs()
  const antiRepeat = useAntiRepeatDays()
  const week = useWeek(ownerId, meals.data, todayKey)

  const antiRepeatDays = antiRepeat.data
  const windowSize = precedingWindow(antiRepeatDays)
  const preceding = usePrecedingSlots(
    ownerId,
    addDays(todayKey, -windowSize),
    todayKey,
  )
  const precedingDays = precedingMealIds(preceding, todayKey, windowSize)

  const regeneration = useRegenerateWeek({
    familyId,
    ownerId,
    owner,
    meals: meals.data,
    prefs: prefs.data,
    antiRepeatDays,
    precedingDays,
    view: week.data,
    todayKey,
    onStart: onRegenerate,
  })

  return {
    profiles: profiles.data,
    profile,
    owner,
    ownerCorridorApplies,
    meals: meals.data,
    prefs: prefs.data,
    antiRepeatDays,
    view: week.data,
    shortage: poolShortageFor(meals.data, owner, antiRepeatDays),
    regeneration,
    swapInput: week.data && {
      view: week.data,
      pool: poolForProfile(meals.data, owner),
      ownerPortion: owner?.portion ?? null,
      prefs: prefs.data,
      antiRepeatDays,
      precedingDays,
    },
    isLoading:
      profiles.isLoading ||
      meals.isLoading ||
      week.isLoading ||
      antiRepeat.isLoading,
    problems: [
      meals.problems,
      profiles.problems,
      prefs.problems,
      week.problems,
    ],
  }
}
