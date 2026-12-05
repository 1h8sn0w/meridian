import { useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import {
  addDays,
  dateKey,
  formatDayCalories,
  startOfWeek,
} from '@meridian/core'
import type { Meal } from '@meridian/core'
import { useActiveProfile } from '../lib/active-profile'
import {
  useCalendarDays,
  useDayPlan,
  useMeals,
  usePlannedDayCount,
  useProfiles,
} from '../lib/data/queries'
import { formatDayTitle, formatWeekRange } from '../lib/format'
import { useMessages } from '../lib/i18n/use-messages'
import { shareOrCopy } from '../lib/share'
import type { ShareOutcome } from '../lib/share'
import { useNow } from '../lib/use-now'
import { weekMenuText } from '../lib/week-share'
import type { CalendarSearch } from '../lib/calendar-search'
import { AppShell } from './AppShell'
import { DayMacroTotals } from './DayMacroTotals'
import type { MacroGoals } from './DayMacroTotals'
import { DayTotal } from './DayTotal'
import { CaretLeft, CaretRight, ShareNetwork } from '@phosphor-icons/react'
import { SlotRow } from './SlotRow'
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

export function CalendarScreen() {
  const messages = useMessages()
  const t = messages.calendar
  const todayKey = dateKey(useNow())

  const profilesRead = useProfiles()
  const {
    profile,
    planOwnerId: ownerId,
    planOwner: owner,
    ownerCorridorApplies,
  } = useActiveProfile(profilesRead.data)
  const mealsRead = useMeals(profile?.portion)

  const search = useSearch({ from: '/calendar' })
  const selected = search.day ?? todayKey
  const start = search.week ?? (selected ? startOfWeek(selected) : '')
  const end = start ? addDays(start, 6) : ''
  const navigate = useNavigate({ from: '/calendar' })
  const setView = (next: CalendarSearch) =>
    void navigate({
      search: next,
      replace: true,
      resetScroll: false,
      viewTransition: false,
    })

  const plannedRead = usePlannedDayCount(ownerId)
  const problems = [
    mealsRead.problems,
    profilesRead.problems,
    plannedRead.problems,
  ]

  const atToday =
    todayKey !== '' &&
    start <= todayKey &&
    todayKey <= end &&
    selected === todayKey

  return (
    <AppShell
      title={messages.titles.calendar}
      subtitle={plannedRead.data > 0 ? t.planned(plannedRead.data) : t.history}
    >
      <Problems of={problems} />

      {!profile ? (
        <Panel title={messages.common.profileFirst}>
          <Hint>{t.profileFirstHint}</Hint>
        </Panel>
      ) : (
        <>
          {start ? (
            <Panel>
              <div className="mb-3 flex items-center justify-between gap-2">
                <IconButton
                  label={t.previous}
                  onClick={() =>
                    setView({ week: addDays(start, -7), day: selected })
                  }
                >
                  <CaretLeft size={16} weight="bold" />
                </IconButton>
                <span className="text-base font-semibold tracking-tight">
                  {formatWeekRange(start, end)}
                </span>
                <IconButton
                  label={t.next}
                  onClick={() =>
                    setView({ week: addDays(start, 7), day: selected })
                  }
                >
                  <CaretRight size={16} weight="bold" />
                </IconButton>
              </div>

              <WeekGrid
                key={start}
                ownerId={ownerId}
                start={start}
                end={end}
                selected={selected}
                todayKey={todayKey}
                meals={mealsRead.data}
                onSelect={(date) => setView({ day: date })}
              />

              {atToday ? null : (
                <div className="mt-3">
                  <Button block onClick={() => setView({})}>
                    {messages.titles.today}
                  </Button>
                </div>
              )}
            </Panel>
          ) : null}

          {plannedRead.data === 0 && !plannedRead.isLoading ? (
            <Panel>
              <Hint>{t.empty}</Hint>
              <ButtonLink to="/week" block>
                {messages.common.openWeekScreen}
              </ButtonLink>
            </Panel>
          ) : null}

          {selected ? (
            <DaySection
              key={selected}
              ownerId={ownerId}
              date={selected}
              todayKey={todayKey}
              meals={mealsRead.data}
              goals={profile}
              ownerCorridorApplies={ownerCorridorApplies}
            />
          ) : null}

          {profile.sharedPlanWith ? (
            <Meta>{t.shared(owner?.name ?? '—')}</Meta>
          ) : null}
        </>
      )}
    </AppShell>
  )
}

function WeekGrid({
  ownerId,
  start,
  end,
  selected,
  todayKey,
  meals,
  onSelect,
}: {
  ownerId: string | null
  start: string
  end: string
  selected: string
  todayKey: string
  meals: ReadonlyArray<Meal>
  onSelect: (date: string) => void
}) {
  const daysRead = useCalendarDays(ownerId, start, end, meals)
  const messages = useMessages()
  const unit = messages.common.kcalUnit

  return (
    <>
      <Problems of={[daysRead.problems]} />

      <div className="grid grid-cols-7 gap-1 motion-safe:animate-rise">
        {messages.calendar.weekdays.map((dow, i) => {
          const key = addDays(start, i)
          const day = daysRead.data.get(key)
          const kcal = day ? formatDayCalories(day.calories, unit) : ''
          const isSelected = key === selected
          const border = isSelected
            ? 'border-transparent bg-accent-fill text-button-ink shadow-accent'
            : key === todayKey
              ? 'border-accent bg-app text-content'
              : 'border-transparent bg-app text-content hover:border-line'
          return (
            <button
              key={key}
              type="button"
              aria-pressed={isSelected}
              aria-label={
                formatDayTitle(key) +
                (daysRead.isLoading
                  ? ''
                  : day
                    ? kcal
                      ? ', ' + kcal
                      : ''
                    : messages.calendar.noPlanLabel)
              }
              onClick={() => onSelect(key)}
              className={`flex cursor-pointer flex-col items-center gap-0.5 rounded-2xl border px-0 py-2 transition-colors duration-300 motion-safe:transition motion-safe:ease-spring motion-safe:active:scale-95 ${border}`}
            >
              <span className="text-xs opacity-70">{dow}</span>
              <span className="font-mono text-base font-semibold tabular-nums">
                {Number(key.slice(8, 10))}
              </span>
              <span className="flex flex-wrap justify-center font-mono text-xs tabular-nums tracking-tight opacity-70">
                {daysRead.isLoading ? null : !day ? (
                  '—'
                ) : kcal ? (
                  <>
                    {day.calories.approx ? <span>≈</span> : null}
                    <span>{day.calories.total}</span>
                  </>
                ) : null}
              </span>
            </button>
          )
        })}
      </div>
    </>
  )
}

function DaySection({
  ownerId,
  date,
  todayKey,
  meals,
  goals,
  ownerCorridorApplies,
}: {
  ownerId: string | null
  date: string
  todayKey: string
  meals: ReadonlyArray<Meal>
  goals: MacroGoals
  ownerCorridorApplies: boolean
}) {
  const daysRead = useCalendarDays(ownerId, date, date, meals)
  const planRead = useDayPlan(ownerId, date)
  const day = daysRead.data.get(date) ?? null
  const problems = [daysRead.problems, planRead.problems]
  const messages = useMessages()
  const t = messages.calendar
  const [shared, setShared] = useState<ShareOutcome | null>(null)

  const menuText = day
    ? weekMenuText([{ date, isPast: date < todayKey, slots: day.slots }])
    : ''

  const shareDay = async () =>
    setShared(
      await shareOrCopy({ title: messages.week.menuTitle, text: menuText }),
    )

  return (
    <Panel>
      <h2 className="mb-2 mt-0 text-lg font-semibold tracking-tight">
        {formatDayTitle(date)}{' '}
        {date === todayKey ? (
          <Tag tone="accent">{messages.common.todayTag}</Tag>
        ) : null}
      </h2>

      <Problems of={problems} />

      {!day ? (
        daysRead.isLoading ? null : (
          <Hint>
            {t.noPlan}
            {todayKey && date >= todayKey ? t.noPlanFuture : ''}
          </Hint>
        )
      ) : (
        <>
          {day.slots.map((slotView) => (
            <SlotRow key={slotView.id} slotView={slotView} />
          ))}

          <DayTotal
            calories={day.calories}
            plan={ownerCorridorApplies ? planRead.data : null}
          />
          <DayMacroTotals macros={day.macros} goals={goals} />

          {menuText ? (
            <div className="mt-3">
              <Button block onClick={() => void shareDay()}>
                <ShareNetwork aria-hidden size={18} />
                {t.shareDay}
              </Button>
              {shared === 'copied' ? <InfoText>{t.dayCopied}</InfoText> : null}
              {shared === 'failed' ? (
                <Warn>{messages.common.shareFailed}</Warn>
              ) : null}
            </div>
          ) : null}

          {todayKey && date < todayKey ? <Meta>{t.past}</Meta> : null}
        </>
      )}
    </Panel>
  )
}
