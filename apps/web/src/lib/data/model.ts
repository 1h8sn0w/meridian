import {
  DEFAULTS,
  MEAL_TYPES,
  dayCalories,
  dayMacros,
  mealForPortion,
  profileFromRow,
} from '@meridian/core'
import type {
  DayCalories,
  DayMacros,
  DayMeals,
  Meal,
  MealType,
  PlanDay,
  PortionLetter,
  Profile,
  Row,
  WeekParams,
  WeekPlan,
  WeekWarning,
} from '@meridian/core'
import type { MealWindow } from '../day-clock'
import { messages } from '../i18n/locale.ts'

export type AppProfile = Profile & { color: string }

export type ShoppingExtra = { id: string; name: string; checked: boolean }

const SLOT_ORDER: ReadonlyArray<MealType> = [
  'breakfast',
  'lunch',
  'snack',
  'dinner',
]

export type SlotView = {
  id: string
  slot: MealType
  mealId: string
  meal: Meal | null
  swapped: boolean
  hasPhoto: boolean
}

export type DayView = {
  date: string
  dayIndex: number
  slots: Array<SlotView>
  byType: Partial<Record<MealType, SlotView>>
  calories: DayCalories
  macros: DayMacros
  isPast: boolean
  isToday: boolean
}

const WEEK_WARNING_CODES: Record<WeekWarning['code'], true> = {
  caloriesUnknown: true,
  corridorWidened: true,
  mixBlockedByDislikes: true,
  mixImpossible: true,
  mixFailed: true,
  mixFailedCorridorWidened: true,
  dislikedKept: true,
}

function isWeekWarning(value: unknown): value is WeekWarning {
  if (typeof value !== 'object' || value === null || !('code' in value)) {
    return false
  }
  return (
    typeof value.code === 'string' &&
    Object.hasOwn(WEEK_WARNING_CODES, value.code)
  )
}

export type WeekView = {
  id: string
  profileId: string
  startDate: string
  generatedAt: string
  params: WeekParams
  usedCorridor: number
  sources: Array<string>
  warnings: Array<WeekWarning>
  days: Array<DayView>
  missing: number
}

function text(row: Row, column: string): string {
  const value = row[column]
  return value === null || value === undefined ? '' : String(value)
}

function int(row: Row, column: string): number {
  const value = Number(row[column])
  return Number.isFinite(value) ? value : 0
}

function jsonArray(row: Row, column: string): Array<unknown> {
  const value = row[column]
  if (typeof value !== 'string' || !value) return []
  try {
    const parsed: unknown = JSON.parse(value)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function jsonStrings(row: Row, column: string): Array<string> {
  return jsonArray(row, column).map(String)
}

function planWarnings(row: Row): Array<WeekWarning> {
  return jsonArray(row, 'warnings').filter(isWeekWarning)
}

export function antiRepeatDaysFromRow(row: Row): number | null {
  const value = row.anti_repeat_days
  if (value === null || value === undefined) return null
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > DEFAULTS.days
  )
    throw new Error(messages().antiRepeat.savedBroken(String(value)))
  return value
}

export function appProfileFromRow(row: Row): AppProfile {
  const color = text(row, 'color').trim().toLowerCase()
  return {
    ...profileFromRow(row),
    color: /^#[0-9a-f]{6}$/.test(color) ? color : '#4f9dff',
  }
}

type FoldedDay = {
  dayIndex: number
  byType: Partial<Record<MealType, SlotView>>
  slots: Array<SlotView>
  calories: DayCalories
  macros: DayMacros
}

function foldSlotRows(
  slotRows: ReadonlyArray<Row>,
  meals: ReadonlyMap<string, Meal>,
): { days: Map<string, FoldedDay>; missing: number } {
  const byDate = new Map<
    string,
    { dayIndex: number; byType: Partial<Record<MealType, SlotView>> }
  >()
  let missing = 0

  for (const row of slotRows) {
    const slot = text(row, 'slot') as MealType
    if (!MEAL_TYPES.includes(slot)) continue
    const mealId = text(row, 'meal_id')
    const meal = meals.get(mealId) ?? null
    if (!meal) missing += 1
    const view: SlotView = {
      id: text(row, 'id'),
      slot,
      mealId,
      meal,
      swapped: int(row, 'swapped') === 1,
      hasPhoto: int(row, 'has_photo') === 1,
    }
    const date = text(row, 'date')
    const found = byDate.get(date)
    if (found) found.byType[slot] = view
    else
      byDate.set(date, {
        dayIndex: int(row, 'day_index'),
        byType: { [slot]: view },
      })
  }

  const days = new Map<string, FoldedDay>()
  for (const [date, { dayIndex, byType }] of byDate) {
    const slots = SLOT_ORDER.map((type) => byType[type]).filter(
      (view): view is SlotView => view !== undefined,
    )
    const dayMeals: Partial<Record<MealType, Meal | null>> = {}
    for (const view of slots) dayMeals[view.slot] = view.meal
    days.set(date, {
      dayIndex,
      byType,
      slots,
      calories: dayCalories(dayMeals),
      macros: dayMacros(dayMeals),
    })
  }
  return { days, missing }
}

export function buildWeekView(
  planRow: Row,
  slotRows: ReadonlyArray<Row>,
  meals: ReadonlyMap<string, Meal>,
  todayKey: string,
): WeekView {
  const folded = foldSlotRows(slotRows, meals)

  const days: Array<DayView> = [...folded.days]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([date, day]): DayView => ({
      date,
      ...day,
      isPast: date < todayKey,
      isToday: date === todayKey,
    }))

  return {
    id: text(planRow, 'id'),
    profileId: text(planRow, 'profile_id'),
    startDate: text(planRow, 'start_date'),
    generatedAt: text(planRow, 'generated_at'),
    params: {
      targetCalories: int(planRow, 'target_calories'),
      corridor: int(planRow, 'corridor'),
      antiRepeatDays: int(planRow, 'anti_repeat_days'),
      days: int(planRow, 'days'),
    },
    usedCorridor: int(planRow, 'used_corridor'),
    sources: jsonStrings(planRow, 'sources'),
    warnings: planWarnings(planRow),
    days,
    missing: folded.missing,
  }
}

export function manualSwapsAhead(view: WeekView): number {
  return view.days
    .filter((day) => !day.isPast)
    .flatMap((day) => day.slots)
    .filter((slot) => slot.swapped).length
}

function slotTypesIn(view: WeekView): ReadonlySet<MealType> {
  return new Set(view.days.flatMap((day) => day.slots.map((slot) => slot.slot)))
}

export function windowsInPlan(
  windows: ReadonlyArray<MealWindow>,
  view: WeekView | null | undefined,
): ReadonlyArray<MealWindow> {
  if (!view?.days.length) return windows
  const planned = slotTypesIn(view)
  return windows.filter((window) => planned.has(window.type))
}

export function snackSettingDrift(
  view: WeekView,
  owner: Pick<Profile, 'withSnack'> | null | undefined,
): 'on' | 'off' | null {
  if (!owner || !view.days.length) return null
  if (slotTypesIn(view).has('snack') === owner.withSnack) return null
  return owner.withSnack ? 'on' : 'off'
}

export type CalendarDayView = {
  date: string
  slots: Array<SlotView>
  calories: DayCalories
  macros: DayMacros
}

export function buildCalendarDays(
  slotRows: ReadonlyArray<Row>,
  meals: ReadonlyMap<string, Meal>,
): Map<string, CalendarDayView> {
  const out = new Map<string, CalendarDayView>()
  for (const [date, { slots, calories, macros }] of foldSlotRows(
    slotRows,
    meals,
  ).days) {
    out.set(date, { date, slots, calories, macros })
  }
  return out
}

export type MealDate = { date: string; slot: MealType }

export function mealDates(
  slotRows: ReadonlyArray<Row>,
  mealId: string,
): Array<MealDate> {
  return [...buildCalendarDays(slotRows, new Map()).values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .flatMap((day) =>
      day.slots
        .filter((view) => view.mealId === mealId)
        .map((view) => ({ date: day.date, slot: view.slot })),
    )
}

export function plannedMealIds(slotRows: ReadonlyArray<Row>): Set<string> {
  return new Set(
    [...buildCalendarDays(slotRows, new Map()).values()].flatMap((day) =>
      day.slots.map((view) => view.mealId),
    ),
  )
}

export function toWeekPlan(
  view: WeekView,
  portion: PortionLetter | null,
): WeekPlan | null {
  const days: Array<PlanDay> = []
  for (const day of view.days) {
    const meals: DayMeals = {}
    for (const slot of day.slots) {
      if (!slot.meal) return null
      meals[slot.slot] = mealForPortion(slot.meal, portion)
    }
    days.push({ meals, calories: dayCalories(meals) })
  }
  return {
    days,
    params: view.params,
    usedCorridor: view.usedCorridor,
    sources: view.sources,
    mixed: false,
    mixPossible: false,
    warnings: view.warnings,
  }
}
