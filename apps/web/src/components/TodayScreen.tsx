import { useState } from 'react'
import {
  addDays,
  dateKey,
  formatMealCalories,
  poolShortageFor,
  precedingMealIds,
  precedingWindow,
} from '@meridian/core'
import type { MealType, PortionLetter, TastePrefs } from '@meridian/core'
import { useActiveProfile } from '../lib/active-profile'
import {
  prefOf,
  useAntiRepeatDays,
  useMeals,
  usePrecedingSlots,
  useProfiles,
  useTastePrefs,
  useWeek,
} from '../lib/data/queries'
import { windowsInPlan } from '../lib/data/model'
import type { DayView, WeekView } from '../lib/data/model'
import { formatToday } from '../lib/format'
import { minutesOf, useNow } from '../lib/use-now'
import { formatMinute, slotAt, windowsAfter } from '../lib/day-clock'
import type { MealWindow } from '../lib/day-clock'
import { useMealWindows } from '../lib/meal-windows'
import { AntiRepeatPanel } from './AntiRepeat'
import { AppShell } from './AppShell'
import { DayClock } from './DayClock'
import { DayMacroTotals } from './DayMacroTotals'
import type { MacroGoals } from './DayMacroTotals'
import { DayTotal } from './DayTotal'
import { FirstSteps } from './FirstSteps'
import { MealDetails, MealMarks } from './MealDetails'
import { MealHoursPanel } from './MealHours'
import { ProfilesSheet } from './ProfilesSheet'
import { RecipeLink } from './RecipeLink'
import {
  RegenerateButton,
  RegenerateConfirm,
  useRegenerateWeek,
} from './RegenerateWeek'
import type { RegenerateWeek } from './RegenerateWeek'
import { RemindersPanel } from './Reminders'
import { MealPhoto, SlotRow } from './SlotRow'
import { SwapDialog } from './SwapDialog'
import { ArrowsLeftRight, Heart, Prohibit } from '@phosphor-icons/react'
import { Button, Hint, Meta, Panel, Problems, Tag, Warn } from './ui'
import { useMessages } from '../lib/i18n/use-messages'

export function TasteMark({
  value,
}: {
  value: 'favorite' | 'disliked' | null
}) {
  const t = useMessages()
  if (!value) return null
  return value === 'favorite' ? (
    <Tag tone="accent">
      <Heart weight="fill" size={12} role="img" aria-label={t.taste.favorite} />
    </Tag>
  ) : (
    <Tag tone="warn">
      <Prohibit
        weight="bold"
        size={12}
        role="img"
        aria-label={t.taste.disliked}
      />
    </Tag>
  )
}

export function TodayScreen({ familyId }: { familyId: string }) {
  const now = useNow()
  const t = useMessages()
  const minutes = minutesOf(now)
  const todayKey = dateKey(now)

  const profilesRead = useProfiles()
  const {
    profile,
    planOwnerId: ownerId,
    planOwner: owner,
    ownerCorridorApplies,
  } = useActiveProfile(profilesRead.data)
  const mealsRead = useMeals(profile?.portion)
  const prefsRead = useTastePrefs()
  const antiRepeatDays = useAntiRepeatDays().data
  const week = useWeek(ownerId, mealsRead.data, todayKey)
  const windowSize = precedingWindow(antiRepeatDays)
  const preceding = usePrecedingSlots(
    ownerId,
    addDays(todayKey, -windowSize),
    todayKey,
  )
  const { problems: windowProblems } = useMealWindows()
  const precedingDays = precedingMealIds(preceding, todayKey, windowSize)
  const regeneration = useRegenerateWeek({
    familyId,
    ownerId,
    owner,
    meals: mealsRead.data,
    prefs: prefsRead.data,
    antiRepeatDays,
    precedingDays,
    view: week.data,
    todayKey,
  })

  const [managing, setManaging] = useState(false)
  const [swapping, setSwapping] = useState<{
    dayIndex: number
    slot: MealType
  } | null>(null)

  const problems = [
    mealsRead.problems,
    profilesRead.problems,
    prefsRead.problems,
    week.problems,
    windowProblems,
  ]
  const loading =
    profilesRead.isLoading || mealsRead.isLoading || week.isLoading

  return (
    <AppShell title={t.titles.today} subtitle={formatToday(now)}>
      <Problems of={problems} />

      <div className="clock-hero mb-4 px-2">
        <DayClock minutes={minutes} full />
      </div>

      {loading ? null : (
        <>
          {profile && week.data ? (
            <CurrentMeal
              minutes={minutes}
              week={week.data}
              profileName={profile.name}
              portion={profile.portion}
              goals={profile}
              ownerCorridorApplies={ownerCorridorApplies}
              showProfileName={profilesRead.data.length > 1}
              prefs={prefsRead.data}
              regeneration={profile.sharedPlanWith ? null : regeneration}
              sharedNote={t.week.sharedNote(owner?.name ?? '—')}
              onSwap={(dayIndex, slot) => setSwapping({ dayIndex, slot })}
            />
          ) : (
            <FirstSteps
              hasProfile={Boolean(profile)}
              mealCount={mealsRead.data.length}
              shortage={poolShortageFor(mealsRead.data, owner, antiRepeatDays)}
              onCreateProfile={() => setManaging(true)}
            />
          )}
          <MealHoursPanel familyId={familyId} />
          <AntiRepeatPanel familyId={familyId} />
          <RemindersPanel week={week.data} />
        </>
      )}

      {managing ? (
        <ProfilesSheet
          profiles={profilesRead.data}
          meals={mealsRead.data}
          familyId={familyId}
          onClose={() => setManaging(false)}
        />
      ) : null}

      {swapping && week.data ? (
        <SwapDialog
          view={week.data}
          dayIndex={swapping.dayIndex}
          slot={swapping.slot}
          pool={mealsRead.data}
          ownerPortion={owner?.portion ?? null}
          prefs={prefsRead.data}
          antiRepeatDays={antiRepeatDays}
          precedingDays={precedingDays}
          onClose={() => setSwapping(null)}
        />
      ) : null}

      <RegenerateConfirm week={regeneration} />
    </AppShell>
  )
}

function CurrentMeal({
  minutes,
  week,
  profileName,
  portion,
  goals,
  ownerCorridorApplies,
  showProfileName,
  prefs,
  regeneration,
  sharedNote,
  onSwap,
}: {
  minutes: number
  week: WeekView
  profileName: string
  portion: PortionLetter | null
  goals: MacroGoals
  ownerCorridorApplies: boolean
  showProfileName: boolean
  prefs: TastePrefs
  regeneration: RegenerateWeek | null
  sharedNote: string
  onSwap: (dayIndex: number, slot: MealType) => void
}) {
  const t = useMessages()
  const heading = (
    <h2 className="mb-2 mt-0 text-lg font-semibold tracking-tight">
      {t.today.current}
      {showProfileName ? (
        <span className="text-accent"> · {profileName}</span>
      ) : null}
    </h2>
  )

  const { windows } = useMealWindows()
  const planned = windowsInPlan(windows, week)
  const active = slotAt(minutes, planned)
  const slot: MealType | null = active.type ?? active.next?.type ?? null
  const dayOffset =
    !active.type && active.next && active.next.startMinute <= minutes ? 1 : 0

  const todayIndex = week.days.findIndex((day) => day.isToday)
  const dayIndex = todayIndex === -1 ? -1 : todayIndex + dayOffset
  const day = dayIndex >= 0 ? week.days[dayIndex] : undefined
  const slotView = slot && day ? day.byType[slot] : undefined
  const meal = slotView?.meal ?? null

  if (!slot) {
    return (
      <Panel>
        {heading}
        <Hint>{t.today.noWindows}</Hint>
      </Panel>
    )
  }

  if (!meal || !day) {
    return (
      <Panel>
        {heading}
        <Hint>
          {todayIndex === -1
            ? t.today.outsidePlan
            : slotView
              ? t.today.mealRemoved
              : t.today.nextOutsidePlan}
        </Hint>
        {regeneration ? (
          <>
            <RegenerateButton week={regeneration} label={t.week.regenerate} />
            {regeneration.error ? <Warn>{regeneration.error}</Warn> : null}
          </>
        ) : (
          <Meta>{sharedNote}</Meta>
        )}
      </Panel>
    )
  }

  const label = active.type
    ? t.today.now(active.type, formatMinute(active.window.endMinute))
    : active.next
      ? t.today.next(
          active.next.type,
          formatMinute(active.next.startMinute),
          dayOffset > 0,
        )
      : ''

  return (
    <>
      <Panel>
        {heading}
        <p className="m-0">
          <Tag tone="accent">{label}</Tag>
        </p>

        {slotView?.hasPhoto ? (
          <MealPhoto mealId={meal.id} className="mt-3 block h-40 w-full" />
        ) : null}

        <div className="flex items-end justify-between gap-3 border-b border-line pb-4 pt-3">
          <div className="min-w-0 flex-auto">
            <div className="text-xl font-semibold leading-snug tracking-tight">
              <RecipeLink mealId={meal.id}>{meal.name}</RecipeLink>{' '}
              <TasteMark value={prefOf(prefs, meal.id)} />{' '}
              <MealMarks meal={meal} />
            </div>
            {meal.source ? (
              <div className="mt-1 text-xs text-muted">{meal.source}</div>
            ) : null}
          </div>
          <div className="whitespace-nowrap font-mono text-lg font-semibold tabular-nums text-accent">
            {formatMealCalories(meal, t.common.kcalUnit)}
          </div>
        </div>

        <MealDetails meal={meal} portion={portion} />

        <DayTotal
          calories={day.calories}
          plan={
            ownerCorridorApplies
              ? {
                  target: week.params.targetCalories,
                  corridor: week.usedCorridor,
                }
              : null
          }
        />
        <DayMacroTotals macros={day.macros} goals={goals} />

        {day.isPast ? null : (
          <div className="mt-4">
            <Button block onClick={() => onSwap(dayIndex, slot)}>
              <ArrowsLeftRight aria-hidden size={18} />
              {t.today.swap}
            </Button>
          </div>
        )}
      </Panel>

      <LaterToday
        day={day}
        windows={windowsAfter(planned, slot)}
        tomorrow={dayOffset > 0}
      />
    </>
  )
}

function LaterToday({
  day,
  windows,
  tomorrow,
}: {
  day: DayView
  windows: ReadonlyArray<MealWindow>
  tomorrow: boolean
}) {
  const t = useMessages()
  const later = windows.flatMap((window) => {
    const slotView = day.byType[window.type]
    return slotView ? [{ window, slotView }] : []
  })
  if (!later.length) return null

  return (
    <Panel title={t.today.later(tomorrow)}>
      {later.map(({ window, slotView }) => (
        <SlotRow
          key={slotView.id}
          slotView={slotView}
          startMinute={window.startMinute}
        />
      ))}
    </Panel>
  )
}
