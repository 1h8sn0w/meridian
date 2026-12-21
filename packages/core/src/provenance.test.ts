import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import {
  dayCalories,
  dayInCorridor,
  dayMacros,
  formatCalories,
  formatDayCalories,
  formatMealCalories,
  hasMacros,
  hasValue,
  isSourceUrl,
  numberFromField,
  nutritionChanges,
  optionalNumber,
  toNumber,
} from './provenance.ts'
import { meal } from './test-support.ts'

test('порожнє, відсутнє й NaN однаково означають «немає»', () => {
  for (const value of [null, undefined, '', '   ', Number.NaN, Infinity, []]) {
    assert.equal(
      hasValue(value),
      false,
      JSON.stringify(value) + ' мало бути «немає»',
    )
  }
})

test('нуль і false — справжні значення, а не порожнеча', () => {
  assert.equal(hasValue(0), true)
  assert.equal(hasValue(false), true)
  assert.equal(hasValue('0'), true)
  assert.equal(hasValue([0]), true)
})

test('поле форми: порожнє → null, нуль → нуль, кома — десятковий роздільник', () => {
  assert.equal(numberFromField(''), null)
  assert.equal(numberFromField('   '), null)
  assert.equal(numberFromField('0'), 0)
  assert.equal(numberFromField(' 180 '), 180)
  assert.equal(numberFromField('1,5'), 1.5)
  assert.equal(numberFromField('12 г'), null)
  assert.equal(numberFromField('-5'), -5)
})

test('числом вважаються лише число й числовий рядок, а не пробіли, false чи масив', () => {
  for (const value of ['  ', false, true, [], [5], {}, null, undefined, NaN]) {
    assert.equal(toNumber(value), null, JSON.stringify(value) + ' — не число')
  }
  assert.equal(toNumber(0), 0)
  assert.equal(toNumber('7'), 7)
})

test('optionalNumber: порожнє → null, число → число, від’ємне → помилка', () => {
  assert.equal(optionalNumber(''), null)
  assert.equal(optionalNumber(null), null)
  assert.equal(optionalNumber(undefined), null)
  assert.equal(optionalNumber('не число'), null)
  assert.equal(optionalNumber(0), 0)
  assert.equal(optionalNumber('185'), 185)
  assert.equal(optionalNumber(12.5), 12.5)
  assert.throws(() => optionalNumber(-1), /невід'ємним числом/)
})

test('секція БЖВ показується, якщо є хоч одне з трьох', () => {
  assert.equal(hasMacros({ protein: 38, fat: null, carbs: null }), true)
  assert.equal(hasMacros({ protein: null, fat: 14.5, carbs: null }), true)
  assert.equal(hasMacros({ protein: null, fat: null, carbs: 60 }), true)
  assert.equal(
    hasMacros({ protein: 0, fat: null, carbs: null }),
    true,
    'Нуль — це значення: секцію показуємо.',
  )
})

test('секція БЖВ ховається цілком, якщо немає жодного', () => {
  assert.equal(hasMacros({ protein: null, fat: null, carbs: null }), false)
})

test('калорійності немає — порожньо, а не «0 ккал»', () => {
  assert.equal(formatCalories(null), '')
  assert.equal(formatCalories(undefined), '')
  assert.equal(formatCalories(Number.NaN), '')
  assert.equal(formatCalories(null, true), '')
})

test('«≈» лише коли піднято прапорець приблизності', () => {
  assert.equal(formatCalories(185, false), '185 ккал')
  assert.equal(formatCalories(460, true), '≈460 ккал')
  assert.equal(
    formatMealCalories(
      meal({ id: 'demo-wb-s2', type: 'snack', calories: 190 }),
    ),
    '190 ккал',
    'Десерт з єдиною цифрою з PDF — без «≈».',
  )
  assert.equal(
    formatMealCalories(
      meal({
        id: 'demo-l1',
        type: 'lunch',
        calories: 850,
        caloriesApprox: true,
      }),
    ),
    '≈850 ккал',
  )
})

test('нуль калорій — це «0 ккал», а не порожньо', () => {
  assert.equal(formatCalories(0), '0 ккал')
})

test('денна сума рахує лише відомі значення й каже, скільки їх бракує', () => {
  const day = {
    breakfast: meal({ id: 'b', type: 'breakfast', calories: 400 }),
    lunch: meal({ id: 'l', type: 'lunch', calories: 600 }),
    dinner: meal({ id: 'd', type: 'dinner', calories: null }),
    snack: meal({ id: 's', type: 'snack', calories: 300 }),
  }
  assert.deepEqual(dayCalories(day), { total: 1300, unknown: 1, approx: false })
})

test('відсутній слот у денну суму не входить і невідомим не рахується', () => {
  const day = {
    breakfast: meal({ id: 'b', type: 'breakfast', calories: 400 }),
    lunch: meal({ id: 'l', type: 'lunch', calories: 600 }),
    dinner: meal({ id: 'd', type: 'dinner', calories: 700 }),
  }
  assert.deepEqual(dayCalories(day), { total: 1700, unknown: 0, approx: false })
  assert.deepEqual(dayCalories({ ...day, snack: null }), {
    total: 1700,
    unknown: 1,
    approx: false,
  })
})

test('приблизна складова робить приблизною всю денну суму', () => {
  const day = {
    breakfast: meal({
      id: 'b',
      type: 'breakfast',
      calories: 400,
      caloriesApprox: true,
    }),
    lunch: meal({ id: 'l', type: 'lunch', calories: 600 }),
    dinner: meal({ id: 'd', type: 'dinner', calories: 700 }),
    snack: meal({ id: 's', type: 'snack', calories: 300 }),
  }
  const sum = dayCalories(day)
  assert.deepEqual(sum, { total: 2000, unknown: 0, approx: true })
  assert.equal(formatDayCalories(sum), '≈2000 ккал')
})

test('неповна сума не маркується через «≈» — це різні речі', () => {
  const partial = { total: 1300, unknown: 1, approx: false }
  assert.equal(formatDayCalories(partial), '1300 ккал')
  assert.equal(
    formatDayCalories({ total: 0, unknown: 4, approx: false }),
    '',
    'Не відома жодна складова — показувати нічого.',
  )
})

test('день у коридорі — лише з повною сумою й не далі за коридор від цілі', () => {
  const full = (total: number) => ({ total, unknown: 0, approx: false })
  assert.equal(dayInCorridor(full(1900), 1800, 100), true)
  assert.equal(dayInCorridor(full(1700), 1800, 100), true)
  assert.equal(dayInCorridor(full(1901), 1800, 100), false)
  assert.equal(dayInCorridor(full(1800), 1800, 0), true)
  assert.equal(
    dayInCorridor({ total: 1800, unknown: 1, approx: false }, 1800, 100),
    false,
  )
})

test('правка калорій і правка БЖВ розрізняються — кожна знімає лише свою «≈»', () => {
  const before = {
    Ч: { calories: 300, protein: 23.5, fat: null, carbs: null },
    Ж: { calories: null, protein: null, fat: null, carbs: null },
  }
  assert.deepEqual(nutritionChanges(before, structuredClone(before)), {
    calories: false,
    macros: false,
  })
  assert.deepEqual(
    nutritionChanges(before, { ...before, Ч: { ...before.Ч, calories: 320 } }),
    { calories: true, macros: false },
  )
  assert.deepEqual(
    nutritionChanges(before, { ...before, Ж: { ...before.Ж, fat: 4 } }),
    { calories: false, macros: true },
  )
})

test('БЖВ дня: повна сума кожного поля без пропусків і без «≈»', () => {
  const day = {
    breakfast: meal({
      id: 'b',
      type: 'breakfast',
      protein: 20,
      fat: 10,
      carbs: 50,
    }),
    lunch: meal({ id: 'l', type: 'lunch', protein: 35, fat: 0, carbs: 60 }),
    dinner: meal({ id: 'd', type: 'dinner', protein: 30, fat: 15, carbs: 40 }),
    snack: meal({ id: 's', type: 'snack', protein: 5, fat: 5, carbs: 20 }),
  }
  assert.deepEqual(dayMacros(day), {
    protein: { total: 90, known: 4, unknown: 0, approx: false },
    fat: { total: 30, known: 4, unknown: 0, approx: false },
    carbs: { total: 170, known: 4, unknown: 0, approx: false },
  })
})

test('БЖВ дня: страва без цифри поля рахується окремо, а не нулем', () => {
  const day = {
    breakfast: meal({
      id: 'b',
      type: 'breakfast',
      protein: 20,
      fat: null,
      carbs: 50,
    }),
    lunch: meal({ id: 'l', type: 'lunch' }),
    dinner: meal({ id: 'd', type: 'dinner', protein: 30, fat: 15, carbs: 40 }),
    snack: null,
  }
  assert.deepEqual(dayMacros(day), {
    protein: { total: 50, known: 2, unknown: 2, approx: false },
    fat: { total: 15, known: 1, unknown: 3, approx: false },
    carbs: { total: 90, known: 2, unknown: 2, approx: false },
  })
})

test('БЖВ дня: день без перекусу не має дірки на місці перекусу', () => {
  const day = {
    breakfast: meal({ id: 'b', type: 'breakfast', protein: 20 }),
    lunch: meal({ id: 'l', type: 'lunch', protein: 35 }),
    dinner: meal({ id: 'd', type: 'dinner', protein: 30 }),
  }
  assert.deepEqual(dayMacros(day).protein, {
    total: 85,
    known: 3,
    unknown: 0,
    approx: false,
  })
})

test('БЖВ дня: «≈» лише в полі, куди ввійшла приблизна цифра', () => {
  const day = {
    breakfast: meal({
      id: 'b',
      type: 'breakfast',
      protein: 23.5,
      macrosApprox: true,
    }),
    lunch: meal({ id: 'l', type: 'lunch', protein: 30, fat: 12 }),
  }
  const sum = dayMacros(day)
  assert.equal(sum.protein.approx, true)
  assert.equal(sum.protein.total, 53.5)
  assert.equal(sum.fat.approx, false)
  assert.equal(sum.fat.known, 1)
})

test('серверний CHECK meal.source_url пускає рівно те, що isSourceUrl', () => {
  const sql = readFileSync(
    new URL('../../db/migrations/0020_meal_source_url.sql', import.meta.url),
    'utf8',
  )
  const pattern = /~ '([^']+)'/.exec(sql)?.[1]
  assert.ok(pattern, 'у міграції немає шаблону CHECK')
  const server = new RegExp(pattern)
  const urls = [
    'https://www.bbcgoodfood.com/recipes/shakshuka',
    'https://recipes.example.com/oats?x=1',
    'https://example.com',
    'http://example.com/a',
    'javascript:alert(1)',
    'https://example',
    'https://exa mple.com/a',
    'HTTPS://EXAMPLE.COM/',
    'https://example.com/a b',
    '',
  ]
  for (const url of urls) {
    assert.equal(server.test(url), isSourceUrl(url), url)
  }
  assert.equal(isSourceUrl('https://example.com/a'), true)
  assert.equal(isSourceUrl('javascript:alert(1)'), false)
})
