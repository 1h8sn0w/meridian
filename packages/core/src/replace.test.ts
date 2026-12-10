import { test } from 'node:test'
import assert from 'node:assert/strict'

import { generateWeek } from './generator.ts'
import { replaceSlot, suggestReplacements } from './replace.ts'
import { MEAL_TYPES } from './types.ts'
import type { Meal, MealType, WeekPlan } from './types.ts'
import { meal, mixedPool, prefs, profile, seeded } from './test-support.ts'

function plan(pool: Array<Meal>, targetCalories = 2050): WeekPlan {
  const result = generateWeek(pool, {
    targetCalories,
    corridor: 100,
    random: seeded(101),
  })
  assert.ok(result.ok, result.ok ? '' : JSON.stringify(result.error))
  return result
}

test('кандидати — лише страви того ж слота, без поточної', () => {
  const pool = mixedPool()
  const week = plan(pool)
  const result = suggestReplacements(pool, week, 2, 'lunch')
  assert.ok(result.ok, result.ok ? '' : JSON.stringify(result.error))

  assert.equal(result.current.id, week.days[2]?.meals.lunch?.id)
  assert.ok(result.candidates.length > 0)
  for (const candidate of result.candidates) {
    assert.equal(candidate.meal.type, 'lunch')
    assert.notEqual(candidate.meal.id, result.current.id)
  }
})

test('MER-28: порушення названі поіменно, а кандидат позначений невалідним', () => {
  const pool = mixedPool()
  pool.push(
    meal({
      id: 'lunch-huge',
      type: 'lunch',
      calories: 1600,
      source: 'Тиждень 2',
    }),
  )
  const week = plan(pool)
  const result = suggestReplacements(pool, week, 3, 'lunch')
  assert.ok(result.ok, result.ok ? '' : JSON.stringify(result.error))

  const huge = result.candidates.find((c) => c.meal.id === 'lunch-huge')
  assert.ok(huge, 'кандидата не знайдено')
  assert.equal(huge.withinCorridor, false)
  assert.equal(huge.valid, false)
  assert.ok(huge.reasons.includes('outsideCorridor'))
})

test('MER-28: повтор у сусідньому дні позначається, а не мовчки дозволяється', () => {
  const pool = mixedPool()
  const week = plan(pool)
  const neighbourId = week.days[2]?.meals.lunch?.id as string

  const result = suggestReplacements(pool, week, 3, 'lunch')
  assert.ok(result.ok, result.ok ? '' : JSON.stringify(result.error))
  const neighbour = result.candidates.find((c) => c.meal.id === neighbourId)
  assert.ok(neighbour, 'сусідній обід мав бути серед кандидатів')
  assert.equal(neighbour.repeatSoon, true)
  assert.equal(neighbour.valid, false)
  assert.ok(neighbour.reasons.includes('repeatSoon'))
})

test('MER-226: учорашня страва через precedingDays — repeatSoon', () => {
  const one = (type: MealType, id: string) =>
    meal({ id, type, calories: 500, source: 'Тиждень 1' })
  const meals: Record<MealType, Meal> = {
    breakfast: one('breakfast', 'b1'),
    lunch: one('lunch', 'l1'),
    dinner: one('dinner', 'd1'),
    snack: one('snack', 's1'),
  }
  const yesterdayLunch = one('lunch', 'lunch-yesterday')
  const otherLunch = one('lunch', 'lunch-ok')
  const pool = [...Object.values(meals), yesterdayLunch, otherLunch]
  const week: WeekPlan = {
    days: [{ meals, calories: { total: 2000, unknown: 0, approx: false } }],
    params: { targetCalories: 2000, corridor: 100, antiRepeatDays: 3, days: 1 },
    usedCorridor: 100,
    sources: ['Тиждень 1'],
    mixed: false,
    mixPossible: false,
    warnings: [],
  }
  const precedingDays = [
    ['lunch-yesterday', 'b-y', 'd-y', 's-y'],
    ['before-yesterday'],
  ]

  const without = suggestReplacements(pool, week, 0, 'lunch')
  assert.ok(without.ok, without.ok ? '' : JSON.stringify(without.error))
  const open = without.candidates.find((c) => c.meal.id === 'lunch-yesterday')
  assert.ok(open)
  assert.equal(open.repeatSoon, false)
  assert.equal(open.valid, true)

  const withHistory = suggestReplacements(
    pool,
    week,
    0,
    'lunch',
    undefined,
    precedingDays,
  )
  assert.ok(
    withHistory.ok,
    withHistory.ok ? '' : JSON.stringify(withHistory.error),
  )
  const banned = withHistory.candidates.find(
    (c) => c.meal.id === 'lunch-yesterday',
  )
  assert.ok(banned, 'учорашній обід мав бути серед кандидатів')
  assert.equal(banned.repeatSoon, true)
  assert.equal(banned.valid, false)
  assert.ok(banned.reasons.includes('repeatSoon'))
})

test('валідні кандидати стоять першими', () => {
  const pool = mixedPool()
  const week = plan(pool)
  const result = suggestReplacements(pool, week, 4, 'dinner')
  assert.ok(result.ok, result.ok ? '' : JSON.stringify(result.error))

  const validity = result.candidates.map((c) => c.valid)
  const firstInvalid = validity.indexOf(false)
  if (firstInvalid !== -1) {
    assert.ok(
      !validity.slice(firstInvalid).includes(true),
      'валідний кандидат опинився після невалідного',
    )
  }
})

test('MER-18: смак впливає лише на порядок і позначку, не на валідність', () => {
  const pool = mixedPool()
  const week = plan(pool)
  const disliked = pool.find(
    (m) => m.type === 'snack' && m.id !== week.days[0]?.meals.snack?.id,
  ) as Meal

  const neutral = suggestReplacements(pool, week, 0, 'snack')
  const tasted = suggestReplacements(
    pool,
    week,
    0,
    'snack',
    prefs([], [disliked.id]),
  )
  assert.ok(neutral.ok && tasted.ok)

  const before = neutral.candidates.find((c) => c.meal.id === disliked.id)
  const after = tasted.candidates.find((c) => c.meal.id === disliked.id)
  assert.ok(before && after)
  assert.equal(after.disliked, true)
  assert.equal(after.valid, before.valid, 'смак не має змінювати валідність')
})

test('страву без калорійності в кандидати не пускаємо', () => {
  const pool = mixedPool()
  pool.push(meal({ id: 'no-kcal', type: 'dinner', calories: null }))
  const week = plan(pool)
  const result = suggestReplacements(pool, week, 1, 'dinner')
  assert.ok(result.ok, result.ok ? '' : JSON.stringify(result.error))
  assert.ok(!result.candidates.some((c) => c.meal.id === 'no-kcal'))
})

test('сусідній слот без калорійності — коридор не перевіряється, а причина названа', () => {
  const pool = mixedPool()
  const week = plan(pool)
  const day = week.days[1]
  assert.ok(day)
  day.meals.breakfast = meal({
    id: 'breakfast-no-kcal',
    type: 'breakfast',
    calories: null,
  })
  const result = suggestReplacements(pool, week, 1, 'lunch')
  assert.ok(result.ok, result.ok ? '' : JSON.stringify(result.error))
  assert.ok(result.candidates.length > 0)
  for (const candidate of result.candidates) {
    assert.equal(candidate.withinCorridor, false)
    assert.equal(candidate.valid, false)
    assert.ok(candidate.reasons.includes('dayIncomplete'))
    assert.ok(!candidate.reasons.includes('outsideCorridor'))
  }
})

test('неіснуючий день і невідомий слот — зрозуміла відмова', () => {
  const pool = mixedPool()
  const week = plan(pool)

  const noDay = suggestReplacements(pool, week, 42, 'lunch')
  assert.equal(noDay.ok, false)
  assert.deepEqual(noDay.error, { code: 'noDay', day: 43 })

  const noSlot = suggestReplacements(
    pool,
    week,
    0,
    'brunch' as unknown as 'lunch',
  )
  assert.equal(noSlot.ok, false)
  assert.deepEqual(noSlot.error, { code: 'unknownSlot', slot: 'brunch' })
})

test('слота, якого в дні немає, ні запропонувати, ні замінити не можна', () => {
  const pool = mixedPool()
  const result = generateWeek(pool, {
    profile: profile({ id: 'p', targetCalories: 1750, withSnack: false }),
    random: seeded(101),
  })
  assert.ok(result.ok, result.ok ? '' : JSON.stringify(result.error))
  const snack = pool.find((m) => m.type === 'snack') as Meal

  const suggest = suggestReplacements(pool, result, 0, 'snack')
  assert.equal(suggest.ok, false)
  assert.deepEqual(suggest.error, { code: 'noSlot', day: 1, slot: 'snack' })

  const replace = replaceSlot(result, 0, 'snack', snack)
  assert.equal(replace.ok, false)
  assert.deepEqual(replace.error, { code: 'noSlot', day: 1, slot: 'snack' })
})

test('заміна повертає новий план і не чіпає вхідний', () => {
  const pool = mixedPool()
  const week = plan(pool)
  const before = structuredClone(week)

  const target = pool.find(
    (m) => m.type === 'lunch' && m.id !== week.days[1]?.meals.lunch?.id,
  ) as Meal
  const result = replaceSlot(week, 1, 'lunch', target)
  assert.ok(result.ok, result.ok ? '' : JSON.stringify(result.error))

  assert.equal(result.plan.days[1]?.meals.lunch?.id, target.id)
  assert.deepEqual(week, before, 'вхідний план мутовано')
  assert.equal(
    result.plan.days[0],
    week.days[0],
    "Решта днів — ті самі об'єкти: заміна торкається одного дня.",
  )
})

test('калорійність дня після заміни перерахована', () => {
  const pool = mixedPool()
  const week = plan(pool)
  const target = pool.find(
    (m) => m.type === 'snack' && m.id !== week.days[2]?.meals.snack?.id,
  ) as Meal

  const result = replaceSlot(week, 2, 'snack', target)
  assert.ok(result.ok, result.ok ? '' : JSON.stringify(result.error))

  const day = result.plan.days[2]
  assert.ok(day)
  const expected = MEAL_TYPES.reduce(
    (sum, type) => sum + (day.meals[type]?.calories as number),
    0,
  )
  assert.equal(day.calories.total, expected)
  assert.equal(day.calories.unknown, 0)
})

test('набір джерел після заміни перераховується чесно', () => {
  const one = (type: MealType, id: string, source: string) =>
    meal({ id, type, calories: 500, source })

  const meals: Record<MealType, Meal> = {
    breakfast: one('breakfast', 'b1', 'Тиждень 1'),
    lunch: one('lunch', 'l1', 'Тиждень 1'),
    dinner: one('dinner', 'd1', 'Тиждень 1'),
    snack: one('snack', 's1', 'Тиждень 1'),
  }
  const week: WeekPlan = {
    days: [{ meals, calories: { total: 2000, unknown: 0, approx: false } }],
    params: { targetCalories: 2000, corridor: 100, antiRepeatDays: 1, days: 1 },
    usedCorridor: 100,
    sources: ['Тиждень 1'],
    mixed: false,
    mixPossible: false,
    warnings: [],
  }

  const odd = one('lunch', 'l2', 'Тиждень 2')
  const patched = replaceSlot(week, 0, 'lunch', odd)
  assert.ok(patched.ok, patched.ok ? '' : JSON.stringify(patched.error))
  assert.deepEqual(patched.plan.sources, ['Тиждень 1', 'Тиждень 2'])

  const reverted = replaceSlot(patched.plan, 0, 'lunch', meals.lunch)
  assert.ok(reverted.ok, reverted.ok ? '' : JSON.stringify(reverted.error))
  assert.deepEqual(reverted.plan.sources, ['Тиждень 1'])
})

test('страва чужого типу в слот не стає', () => {
  const pool = mixedPool()
  const week = plan(pool)
  const dinner = pool.find((m) => m.type === 'dinner') as Meal

  const result = replaceSlot(week, 0, 'lunch', dinner)
  assert.equal(result.ok, false)
  assert.deepEqual(result.error, {
    code: 'typeMismatch',
    meal: dinner.name,
    mealType: 'dinner',
    slot: 'lunch',
  })
})
