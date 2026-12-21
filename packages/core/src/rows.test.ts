import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  mealFromRow,
  prefsFromRows,
  profileFromRow,
  recipeFromRow,
} from './rows.ts'
import { mealForPortion } from './profile.ts'

const mealRow = {
  id: 'm1',
  family_id: 'f1',
  name: 'Гречка з куркою',
  type: 'lunch',
  calories: 520,
  calories_approx: 0,
  protein: 38,
  fat: null,
  carbs: null,
  ingredients: '[{"name":"сирок","amount":40,"unit":"г"},"овочі на вибір"]',
  source: 'Тиждень 2',
  portions: '[{"component":null,"text":"Ж - 140 г; Ч - 210 г"}]',
}

test('рядок страви розбирається зі значень, які реально дає SQLite', () => {
  const meal = mealFromRow(mealRow)
  assert.equal(meal.id, 'm1')
  assert.equal(meal.type, 'lunch')
  assert.equal(meal.calories, 520)
  assert.equal(meal.caloriesApprox, false)
  assert.equal(meal.protein, 38)
  assert.equal(meal.source, 'Тиждень 2')
  assert.deepEqual(meal.ingredients, [
    { name: 'сирок', amount: 40, unit: 'г' },
    'овочі на вибір',
  ])
  assert.deepEqual(meal.portions, [
    { component: null, text: 'Ж - 140 г; Ч - 210 г' },
  ])
})

test('колонки *_w — цифри порції Ж, без них порція Ж порожня', () => {
  const meal = mealFromRow({
    ...mealRow,
    calories_w: 390,
    protein_w: 28.5,
    fat_w: null,
  })
  assert.deepEqual(meal.nutrition.Ч, {
    calories: 520,
    protein: 38,
    fat: null,
    carbs: null,
  })
  assert.deepEqual(meal.nutrition.Ж, {
    calories: 390,
    protein: 28.5,
    fat: null,
    carbs: null,
  })
  assert.equal(meal.calories, 520, 'страва з рядка читається в порції Ч')
  assert.equal(mealFromRow(mealRow).nutrition.Ж.calories, null)
  assert.equal(mealForPortion(meal, 'Ж').calories, 390)
  assert.equal(mealForPortion(meal, 'Ж').protein, 28.5)
  assert.equal(mealForPortion(meal, null).calories, 520)
  assert.deepEqual(mealForPortion(meal, 'Ж').nutrition, meal.nutrition)
})

test('NULL лишається порожнечею — жодних нулів замість «невідомо»', () => {
  const meal = mealFromRow({
    ...mealRow,
    calories: null,
    protein: null,
    fat: null,
    carbs: null,
    ingredients: null,
    portions: null,
    source: null,
  })
  assert.equal(meal.calories, null)
  assert.equal(meal.protein, null)
  assert.equal(meal.fat, null)
  assert.equal(meal.carbs, null)
  assert.deepEqual(meal.ingredients, [])
  assert.deepEqual(meal.portions, [])
  assert.equal(meal.source, '')
})

test('boolean приїздить і як 1/0, і як true/false', () => {
  assert.equal(
    mealFromRow({ ...mealRow, calories_approx: 1 }).caloriesApprox,
    true,
  )
  assert.equal(
    mealFromRow({ ...mealRow, calories_approx: 0 }).caloriesApprox,
    false,
  )
  assert.equal(
    mealFromRow({ ...mealRow, calories_approx: true }).caloriesApprox,
    true,
  )
  assert.equal(
    mealFromRow({ ...mealRow, calories_approx: '1' }).caloriesApprox,
    true,
  )
})

test('«≈» БЖВ — свій прапорець, рядок без колонки — точні БЖВ', () => {
  assert.equal(mealFromRow(mealRow).macrosApprox, false)
  assert.equal(mealFromRow({ ...mealRow, macros_approx: 1 }).macrosApprox, true)
  assert.equal(
    mealFromRow({ ...mealRow, calories_approx: 1 }).macrosApprox,
    false,
  )
})

test('джерело — лише https-посилання: інше з бази не стає посиланням в інтерфейсі', () => {
  assert.equal(mealFromRow(mealRow).sourceUrl, null)
  assert.equal(
    mealFromRow({ ...mealRow, source_url: 'https://recipes.example.com/a' })
      .sourceUrl,
    'https://recipes.example.com/a',
  )
  for (const source_url of [
    'javascript:alert(1)',
    'http://recipes.example.com/a',
    '',
    null,
    42,
  ]) {
    assert.equal(
      mealFromRow({ ...mealRow, source_url }).sourceUrl,
      null,
      String(source_url),
    )
  }
})

test('маркер ГЕРХ: 1/0 і true/false, а рядок без колонки — «не позначено»', () => {
  assert.equal(mealFromRow({ ...mealRow, gerd: 1 }).gerd, true)
  assert.equal(mealFromRow({ ...mealRow, gerd: true }).gerd, true)
  assert.equal(mealFromRow({ ...mealRow, gerd: 0 }).gerd, false)
  assert.equal(
    mealFromRow(mealRow).gerd,
    false,
    'Стара страва, у якої колонки ще немає.',
  )
  assert.equal(mealFromRow({ ...mealRow, gerd: null }).gerd, false)
})

test('помилки в джерелі: масив рядків, порожнє й чуже відкидаються', () => {
  assert.deepEqual(
    mealFromRow({
      ...mealRow,
      source_issues: '["у день 1 рис 70 г, у день 2 — 100 г", "  ", 5]',
    }).sourceIssues,
    ['у день 1 рис 70 г, у день 2 — 100 г'],
  )
  assert.deepEqual(
    mealFromRow(mealRow).sourceIssues,
    [],
    'Стара страва без колонки — розбіжностей немає.',
  )
  assert.throws(() => mealFromRow({ ...mealRow, source_issues: '{"a":1}' }))
})

test('jsonb приймається і рядком, і вже розібраним масивом', () => {
  const parsed = mealFromRow({
    ...mealRow,
    ingredients: [{ name: 'яйце', amount: 2 }],
  })
  assert.deepEqual(parsed.ingredients, [{ name: 'яйце', amount: 2 }])
})

test('кількість і одиниця кладуться лише тоді, коли є в джерелі', () => {
  const meal = mealFromRow({
    ...mealRow,
    ingredients: '[{"name":"овочі"},{"name":"сир","amount":null,"unit":""}]',
  })
  assert.deepEqual(meal.ingredients, [{ name: 'овочі' }, { name: 'сир' }])
})

test('зіпсований рядок — помилка з поясненням, а не тихе значення', () => {
  assert.throws(
    () => mealFromRow({ ...mealRow, ingredients: '{не json' }),
    /некоректний JSON/,
  )
  assert.throws(
    () => mealFromRow({ ...mealRow, ingredients: '"рядок"' }),
    /не масив/,
  )
  assert.throws(() => mealFromRow({ ...mealRow, type: 'brunch' }), /тип слота/)
  assert.throws(() => mealFromRow({ ...mealRow, name: '  ' }), /порожнє поле/)
})

const profileRow = {
  id: 'p1',
  family_id: 'f1',
  name: 'Я',
  target_calories: 2000,
  corridor: 100,
  color: '#3366ff',
  shared_plan_with: null,
  portion: 'Ч',
  goal_protein: 90,
  goal_fat: null,
  goal_carbs: null,
  meal_ids: null,
}

test('профіль розбирається, порційна літера й цілі БЖВ переносяться як є', () => {
  const profile = profileFromRow(profileRow)
  assert.equal(profile.targetCalories, 2000)
  assert.equal(profile.corridor, 100)
  assert.equal(profile.portion, 'Ч')
  assert.equal(profile.goalProtein, 90)
  assert.equal(profile.goalFat, null)
  assert.equal(profile.sharedPlanWith, null)
})

test('профіль без колонки перекусу — перекус щодня; 0 і false — без перекусу', () => {
  assert.equal(profileFromRow(profileRow).withSnack, true)
  assert.equal(
    profileFromRow({ ...profileRow, with_snack: null }).withSnack,
    true,
  )
  assert.equal(profileFromRow({ ...profileRow, with_snack: 1 }).withSnack, true)
  assert.equal(
    profileFromRow({ ...profileRow, with_snack: 0 }).withSnack,
    false,
  )
  assert.equal(
    profileFromRow({ ...profileRow, with_snack: false }).withSnack,
    false,
  )
})

test('meal_ids: NULL — увесь пул, порожній масив — жодної страви', () => {
  assert.equal(profileFromRow(profileRow).mealIds, null)
  assert.deepEqual(
    profileFromRow({ ...profileRow, meal_ids: '[]' }).mealIds,
    [],
  )
  assert.deepEqual(
    profileFromRow({ ...profileRow, meal_ids: '["m1","m2"]' }).mealIds,
    ['m1', 'm2'],
  )
})

test('невідома порційна літера й недодатна ціль — помилка', () => {
  assert.throws(
    () => profileFromRow({ ...profileRow, portion: 'X' }),
    /порційна літера/,
  )
  assert.throws(
    () => profileFromRow({ ...profileRow, target_calories: 0 }),
    /додатною/,
  )
})

test('смаки збираються в два набори, невідомі значення відкидаються', () => {
  const prefs = prefsFromRows([
    { meal_id: 'm1', value: 'favorite' },
    { meal_id: 'm2', value: 'disliked' },
    { meal_id: 'm3', value: 'whatever' },
    { meal_id: '', value: 'favorite' },
  ])
  assert.deepEqual([...prefs.favorites], ['m1'])
  assert.deepEqual([...prefs.disliked], ['m2'])
})

test('рядок рецепта: кроки з jsonb-тексту, порожнє лишається порожнім', () => {
  const recipe = recipeFromRow({
    id: 'r1',
    meal_id: 'm1',
    steps: '["Відварити гречку 15 хв.","  ","Обсмажити філе.  "]',
    prep_time: 25,
    servings: null,
    photo: '',
  })
  assert.equal(recipe.id, 'r1')
  assert.equal(recipe.mealId, 'm1')
  assert.deepEqual(recipe.steps, ['Відварити гречку 15 хв.', 'Обсмажити філе.'])
  assert.equal(recipe.prepTime, 25)
  assert.equal(
    recipe.servings,
    null,
    'Ні порцій, ні фото в джерелі — і жодного нуля чи порожнього рядка замість.',
  )
  assert.equal(recipe.photo, null)
})

test('рецепт без кроків і без страви: порожній масив проти помилки', () => {
  const bare = recipeFromRow({
    id: 'r2',
    meal_id: 'm2',
    steps: null,
    prep_time: null,
    servings: 2,
    photo: 'data:image/jpeg;base64,AAA',
  })
  assert.deepEqual(bare.steps, [])
  assert.equal(bare.servings, 2)
  assert.equal(bare.photo, 'data:image/jpeg;base64,AAA')

  assert.throws(
    () => recipeFromRow({ id: 'r3', meal_id: '' }),
    /meal_id/,
    'Рецепт без страви — це не рецепт: `meal_id` і є його природний ключ.',
  )
  assert.throws(
    () => recipeFromRow({ id: 'r4', meal_id: 'm4', steps: '{"a":1}' }),
    /не масив/,
  )
})
