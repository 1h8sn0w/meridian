import { useState } from 'react'
import {
  addDays,
  dateKey,
  dayInCorridor,
  formatCalories,
  formatDayCalories,
  poolForProfile,
  poolShortageFor,
  portionOf,
  precedingMealIds,
  precedingWindow,
} from '@meridian/core'
import type {
  MealType,
  PortionLetter,
  Profile,
  TastePrefs,
} from '@meridian/core'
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
import { snackSettingDrift } from '../lib/data/model'
import type { DayView, WeekView } from '../lib/data/model'
import { formatDayTitle, formatMoment } from '../lib/format'
import { useMessages } from '../lib/i18n/use-messages'
import { shareOrCopy } from '../lib/share'
import { useNow } from '../lib/use-now'
import { weekMenuText } from '../lib/week-share'
import { AppShell } from './AppShell'
import {
  RegenerateButton,
  RegenerateConfirm,
  useRegenerateWeek,
} from './RegenerateWeek'
import { SlotRow } from './SlotRow'
import { SwapDialog } from './SwapDialog'
import { TasteMark } from './TodayScreen'
import {
  ArrowsLeftRight,
  CookingPot,
  ShareNetwork,
  ShoppingCart,
} from '@phosphor-icons/react'
import {
  Button,
  ButtonLink,
  Hint,
  IconButton,
  InfoText,
  Meta,
  Panel,
  Problems,
  Tag,
  Warn,
} from './ui'

export function WeekScreen({ familyId }: { familyId: string }) {
  const messages = useMessages()
  const t = messages.week
  const todayKey = dateKey(useNow())

  const profilesRead = useProfiles()
  const {
    profile,
    planOwnerId: ownerId,
    planOwner: owner,
    ownerCorridorApplies,
  } = useActiveProfile(profilesRead.data)
  const mealsRead = useMeals(profile?.portion)
  const prefsRead = useTastePrefs()
  const week = useWeek(ownerId, mealsRead.data, todayKey)

  const antiRepeat = useAntiRepeatDays()
  const antiRepeatDays = antiRepeat.data
  const windowSize = precedingWindow(antiRepeatDays)
  const preceding = usePrecedingSlots(
    ownerId,
    addDays(todayKey, -windowSize),
    todayKey,
  )

  const [error, setError] = useState<string | null>(null)
  const [swapping, setSwapping] = useState<{
    dayIndex: number
    slot: MealType
  } | null>(null)
  const [copied, setCopied] = useState(false)

  const sharedNote =
    profile && profile.sharedPlanWith ? t.sharedNote(owner?.name ?? '—') : null

  const view = week.data
  const regeneration = useRegenerateWeek({
    familyId,
    ownerId,
    owner,
    meals: mealsRead.data,
    prefs: prefsRead.data,
    antiRepeatDays,
    precedingDays: precedingMealIds(preceding, todayKey, windowSize),
    view,
    todayKey,
    onStart: () => {
      setError(null)
      setCopied(false)
    },
  })
  const menuText = view ? weekMenuText(view.days) : ''

  const shareMenu = async () => {
    setError(null)
    setCopied(false)
    const outcome = await shareOrCopy({
      title: t.menuTitle,
      text: menuText,
    })
    if (outcome === 'copied') setCopied(true)
    if (outcome === 'failed') setError(messages.common.shareFailed)
  }

  const loading =
    profilesRead.isLoading ||
    mealsRead.isLoading ||
    week.isLoading ||
    antiRepeat.isLoading
  const shortage =
    loading || sharedNote
      ? []
      : poolShortageFor(mealsRead.data, owner, antiRepeatDays)
  const problems = [
    mealsRead.problems,
    profilesRead.problems,
    prefsRead.problems,
    week.problems,
  ]

  return (
    <AppShell
      title={messages.titles.week}
      subtitle={
        view
          ? t.target(view.params.targetCalories, view.usedCorridor)
          : t.sevenDays
      }
    >
      <Problems of={problems} />

      {loading ? null : !profile ? (
        <Panel title={messages.common.profileFirst}>
          <Hint>{t.profileFirstHint}</Hint>
        </Panel>
      ) : (
        <Panel>
          <RegenerateButton
            week={regeneration}
            label={view ? t.regenerate : t.generate}
            disabled={!!sharedNote || shortage.length > 0}
          />

          {view ? (
            <ButtonLink to="/shopping" block className="mt-2">
              <ShoppingCart aria-hidden size={18} />
              {messages.titles.shopping}
            </ButtonLink>
          ) : null}

          {menuText ? (
            <div className="mt-2">
              <Button block onClick={() => void shareMenu()}>
                <ShareNetwork aria-hidden size={18} />
                {t.shareMenu}
              </Button>
              {copied ? <InfoText>{t.menuCopied}</InfoText> : null}
            </div>
          ) : null}

          {shortage.length ? (
            <>
              <Warn>{t.poolShortage(shortage, antiRepeatDays)}</Warn>
              <ButtonLink to="/meals" block className="mt-2">
                <CookingPot aria-hidden size={18} />
                {t.addMeals}
              </ButtonLink>
            </>
          ) : null}
          {regeneration.error ? <Warn>{regeneration.error}</Warn> : null}
          {error ? <Warn>{error}</Warn> : null}
          {sharedNote && !error ? <Meta>{sharedNote}</Meta> : null}

          {view ? (
            <PlanSummary
              view={view}
              owner={owner}
              viewerPortion={ownerCorridorApplies ? null : portionOf(profile)}
            />
          ) : shortage.length ? null : (
            <Hint>{t.noPlan}</Hint>
          )}
        </Panel>
      )}

      {view?.days.map((day, dayIndex) => (
        <DayCard
          key={day.date}
          day={day}
          plan={
            ownerCorridorApplies
              ? {
                  target: view.params.targetCalories,
                  corridor: view.usedCorridor,
                }
              : null
          }
          prefs={prefsRead.data}
          onSwap={(slot) => setSwapping({ dayIndex, slot })}
        />
      ))}

      {view ? (
        <Panel>
          <Hint>{t.swapHint}</Hint>
        </Panel>
      ) : null}

      <RegenerateConfirm week={regeneration} />

      {swapping && view ? (
        <SwapDialog
          view={view}
          dayIndex={swapping.dayIndex}
          slot={swapping.slot}
          pool={poolForProfile(mealsRead.data, owner)}
          ownerPortion={owner?.portion ?? null}
          prefs={prefsRead.data}
          antiRepeatDays={antiRepeatDays}
          precedingDays={precedingMealIds(preceding, todayKey, windowSize)}
          onClose={() => setSwapping(null)}
        />
      ) : null}
    </AppShell>
  )
}

function PlanSummary({
  view,
  owner,
  viewerPortion,
}: {
  view: WeekView
  owner: Pick<
    Profile,
    'targetCalories' | 'corridor' | 'portion' | 'withSnack'
  > | null
  viewerPortion: PortionLetter | null
}) {
  const messages = useMessages()
  const t = messages.week
  const unit = messages.common.kcalUnit
  const known = view.days.filter((day) => day.calories.unknown === 0)
  const total = known.reduce((sum, day) => sum + day.calories.total, 0)
  const approx = view.days.some((day) => day.calories.approx)
  const incomplete = view.days.length - known.length

  const stale =
    owner !== null &&
    (owner.targetCalories !== view.params.targetCalories ||
      owner.corridor !== view.params.corridor)
  const snackDrift = snackSettingDrift(view, owner)

  const hasToday = view.days.some((day) => day.isToday)

  return (
    <>
      {known.length ? (
        <Meta>
          {t.summary(
            known.length,
            formatCalories(total, approx, unit),
            formatCalories(Math.round(total / known.length), approx, unit),
            view.params.targetCalories,
            view.usedCorridor,
          )}
          {view.sources.length ? t.sources(view.sources.join(', ')) : ''}
        </Meta>
      ) : null}

      {viewerPortion ? (
        <Meta>{t.viewerPortion(viewerPortion, portionOf(owner))}</Meta>
      ) : null}

      {incomplete > 0 ? <Meta>{t.incomplete(incomplete)}</Meta> : null}

      <Meta>{t.generated(formatMoment(view.generatedAt))}</Meta>

      {view.warnings.map((warning) => (
        <Warn key={warning.code}>{t.warning(warning)}</Warn>
      ))}

      {view.missing > 0 ? <Warn>{t.missing(view.missing)}</Warn> : null}

      {stale ? <Warn>{t.stale}</Warn> : null}

      {snackDrift ? (
        <Warn>{snackDrift === 'on' ? t.snackOn : t.snackOff}</Warn>
      ) : null}

      {!hasToday ? <Warn>{t.outsidePlan}</Warn> : null}
    </>
  )
}

function DayCard({
  day,
  plan,
  prefs,
  onSwap,
}: {
  day: DayView
  plan: { target: number; corridor: number } | null
  prefs: TastePrefs
  onSwap: (slot: MealType) => void
}) {
  const messages = useMessages()
  const t = messages.week
  const unit = messages.common.kcalUnit
  const total = formatDayCalories(day.calories, unit)
  const within =
    plan !== null && dayInCorridor(day.calories, plan.target, plan.corridor)

  return (
    <section
      className={`glass mb-4 rounded-3xl px-5 py-4 ${
        day.isToday ? 'outline-2 -outline-offset-1 outline-accent' : ''
      } ${day.isPast ? 'opacity-70' : ''}`}
    >
      <div className="mb-2 flex items-center justify-between gap-2.5">
        <div className="text-base font-semibold tracking-tight">
          {formatDayTitle(day.date)}{' '}
          {day.isToday ? (
            <Tag tone="accent">{messages.common.todayTag}</Tag>
          ) : null}
        </div>
        <div
          className={`whitespace-nowrap rounded-full px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums ${
            plan === null
              ? 'bg-app text-muted'
              : within
                ? 'bg-success-soft text-success'
                : 'bg-warning-soft text-warning'
          }`}
        >
          {total || t.unknownCalories}
          {total && day.calories.unknown > 0
            ? t.incompleteShort
            : total && plan && !within
              ? t.outside
              : ''}
        </div>
      </div>

      {day.slots.map((slotView) => (
        <SlotRow
          key={slotView.id}
          slotView={slotView}
          mark={<TasteMark value={prefOf(prefs, slotView.mealId)} />}
          action={
            day.isPast ? null : (
              <IconButton
                label={t.swap(slotView.slot)}
                onClick={() => onSwap(slotView.slot)}
              >
                <ArrowsLeftRight size={16} />
              </IconButton>
            )
          }
        />
      ))}
    </section>
  )
}
