import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  SHOPPING_CATEGORIES,
  aggregate,
  aggregatePlans,
  categoryOf,
  convenientAmount,
  nameKey,
  planFingerprint,
  planPortions,
  portionScale,
} from './shopping.ts'
import { meal, profile } from './test-support.ts'
import type { ShoppingItem } from './shopping.ts'
import type { Ingredient, Meal } from './types.ts'

function withIngredients(id: string, ingredients: Array<Ingredient>): Meal {
  return { ...meal({ id, type: 'lunch' }), ingredients }
}

function only(items: ReadonlyArray<ShoppingItem>): ShoppingItem {
  assert.equal(items.length, 1)
  const item = items[0]
  assert.ok(item)
  return item
}

test('ключ назви ігнорує регістр і зайві пробіли', () => {
  assert.equal(nameKey('  Гречка  '), 'гречка')
  assert.equal(nameKey('Куряче   філе'), 'куряче філе')
  assert.equal(nameKey('ГРЕЧКА'), nameKey('гречка'))
})

test('категорія — лише за точним збігом назви, без вгадування за підрядком', () => {
  assert.equal(categoryOf('гречка'), 'grain')
  assert.equal(categoryOf('Куряче філе'), 'meat')
  assert.equal(categoryOf('Кисломолочний сир 5%'), 'dairy')
  assert.equal(
    categoryOf('сир'),
    'other',
    '«сир» є всередині «кисломолочний сир 5%», але окремою назвою словник її не знає.',
  )
  assert.equal(categoryOf('драконів фрукт'), 'other')
})

test('назва зі службового ключа об’єкта не проламує словник', () => {
  for (const name of ['constructor', '__proto__', 'toString', 'valueOf']) {
    assert.equal(categoryOf(name), 'other', name)
  }
  const { withQty } = aggregate([
    withIngredients('a', [{ name: 'constructor', amount: 1, unit: 'шт' }]),
  ])
  const known = new Set(SHOPPING_CATEGORIES.map((category) => category.id))
  assert.ok(known.has(only(withQty).category))
})

test('кожна категорія словника оголошена в переліку секцій', () => {
  const known = new Set(SHOPPING_CATEGORIES.map((category) => category.id))
  for (const name of ['гречка', 'банан', 'яйця', 'хліба немає в словнику']) {
    assert.ok(known.has(categoryOf(name)), name)
  }
})

test('однакова назва й однакова одиниця сумуються, різні одиниці — ні', () => {
  const { withQty } = aggregate([
    withIngredients('a', [{ name: 'Гречка', amount: 60, unit: 'г' }]),
    withIngredients('b', [{ name: 'гречка', amount: 40, unit: 'г' }]),
    withIngredients('c', [{ name: 'Яйця', amount: 2, unit: 'шт' }]),
    withIngredients('d', [{ name: 'яйця', amount: 50, unit: 'г' }]),
  ])

  const buckwheat = only(withQty.filter((item) => item.key === 'q:гречка|г'))
  assert.equal(buckwheat.amount, 100)

  const eggs = withQty.filter((item) => nameKey(item.name) === 'яйця')
  assert.deepEqual(eggs.map((item) => item.key).sort(), [
    'q:яйця|г',
    'q:яйця|шт',
  ])
})

test('кожне входження страви в тиждень рахується окремо', () => {
  const lunch = withIngredients('a', [
    { name: 'гречка', amount: 60, unit: 'г' },
  ])
  const { withQty } = aggregate([lunch, lunch])
  assert.equal(only(withQty).amount, 120)
})

test('інгредієнт без кількості лишається без кількості', () => {
  const { withQty, noQty } = aggregate([
    withIngredients('a', ['зелень на вибір (кріп чи петрушка)']),
    withIngredients('b', [{ name: 'сіль', unit: 'до смаку' }]),
    withIngredients('c', ['Зелень на вибір (кріп чи петрушка)']),
  ])

  assert.equal(withQty.length, 0)
  assert.deepEqual(noQty.map((item) => item.key).sort(), [
    'n:зелень на вибір (кріп чи петрушка)',
    'n:сіль',
  ])
  for (const item of noQty) {
    assert.equal(item.amount, null)
    assert.equal(item.unit, null)
  }
})

test('нуль у джерелі — це справжній нуль, а не «немає кількості»', () => {
  const { withQty, noQty } = aggregate([
    withIngredients('a', [{ name: 'цукор', amount: 0, unit: 'г' }]),
  ])
  assert.equal(noQty.length, 0)
  assert.equal(only(withQty).amount, 0)
})

test('кількість без одиниці не отримує вигаданої одиниці', () => {
  const { withQty } = aggregate([
    withIngredients('a', [{ name: 'перепілки', amount: 2 }]),
  ])
  const quail = only(withQty)
  assert.equal(quail.key, 'q:перепілки|')
  assert.equal(quail.unit, null)
  assert.equal(quail.amount, 2)
})

test('порожня назва не стає позицією', () => {
  const { withQty, noQty } = aggregate([
    withIngredients('a', ['   ', { name: '  ', amount: 10, unit: 'г' }]),
  ])
  assert.equal(withQty.length, 0)
  assert.equal(noQty.length, 0)
})

test('позиції йдуть за порядком секцій, усередині — за абеткою', () => {
  const order = SHOPPING_CATEGORIES.map((category) => category.id)
  const { withQty } = aggregate([
    withIngredients('a', [
      { name: 'гречка', amount: 60, unit: 'г' },
      { name: 'шпинат', amount: 50, unit: 'г' },
      { name: 'куряче філе', amount: 120, unit: 'г' },
      { name: 'банан', amount: 1, unit: 'шт' },
      { name: 'кабачок', amount: 80, unit: 'г' },
    ]),
  ])

  const positions = withQty.map((item) => order.indexOf(item.category))
  assert.deepEqual(
    positions,
    [...positions].sort((a, b) => a - b),
  )
  const veg = withQty.filter((item) => item.category === 'veg')
  assert.deepEqual(
    veg.map((item) => item.name),
    ['кабачок', 'шпинат'],
  )
})

test('назва показується як у джерелі, а нормалізується лише ключ', () => {
  const { withQty } = aggregate([
    withIngredients('a', [{ name: 'Куряче Філе', amount: 100, unit: 'г' }]),
    withIngredients('b', [{ name: 'куряче філе', amount: 20, unit: 'г' }]),
  ])
  const fillet = only(withQty)
  assert.equal(fillet.name, 'Куряче Філе')
  assert.equal(fillet.key, 'q:куряче філе|г')
})

const onion = withIngredients('onion', [
  { name: 'цибуля', amount: 1, unit: 'шт' },
  'сіль до смаку',
])

function onions(items: ReturnType<typeof aggregatePlans>): number | null {
  return only(items.withQty).amount
}

test('план на одного дає N, той самий план на двох — 2N, два плани — суму', () => {
  const solo = [profile({ id: 'a' })]
  const shared = [
    profile({ id: 'a' }),
    profile({ id: 'b', sharedPlanWith: 'a' }),
  ]
  const separate = [profile({ id: 'a' }), profile({ id: 'b' })]
  const planA = { ownerId: 'a', meals: [onion, onion] }
  const planB = { ownerId: 'b', meals: [onion] }

  assert.equal(onions(aggregatePlans([planA], planPortions(solo, null))), 2)
  assert.equal(onions(aggregatePlans([planA], planPortions(shared, null))), 4)
  assert.equal(
    onions(aggregatePlans([planA, planB], planPortions(separate, null))),
    3,
  )
})

test('один обраний профіль — одна порція його плану, навіть якщо план спільний', () => {
  const shared = [
    profile({ id: 'a' }),
    profile({ id: 'b', sharedPlanWith: 'a' }),
  ]
  const planA = { ownerId: 'a', meals: [onion] }

  assert.deepEqual([...planPortions(shared, 'a')], [['a', 1]])
  assert.deepEqual([...planPortions(shared, 'b')], [['a', 1]])
  assert.equal(onions(aggregatePlans([planA], planPortions(shared, 'b'))), 1)
})

test('два профілі одного плану з цілями X і 1.5X дають 2.5 порції', () => {
  const family = [
    profile({ id: 'a', targetCalories: 2000 }),
    profile({ id: 'b', targetCalories: 3000, sharedPlanWith: 'a' }),
  ]
  const portions = planPortions(family, null)
  assert.deepEqual([...portions], [['a', 2.5]])
  assert.equal(
    onions(aggregatePlans([{ ownerId: 'a', meals: [onion, onion] }], portions)),
    5,
  )
})

test('обраний профіль спільного плану — його власна порція', () => {
  const family = [
    profile({ id: 'a', targetCalories: 2000 }),
    profile({ id: 'b', targetCalories: 3000, sharedPlanWith: 'a' }),
  ]
  assert.deepEqual([...planPortions(family, 'a')], [['a', 1]])
  assert.deepEqual([...planPortions(family, 'b')], [['a', 1.5]])
})

test('коефіцієнт порції — крок 0.25 у межах 0.5–2', () => {
  assert.equal(portionScale(2000, 2000), 1)
  assert.equal(portionScale(2100, 2000), 1)
  assert.equal(portionScale(2300, 2000), 1.25)
  assert.equal(portionScale(1500, 2000), 0.75)
  assert.equal(portionScale(6000, 2000), 2)
  assert.equal(portionScale(600, 2000), 0.5)
})

test('профіль без цілі чи без власника плану рахується однією порцією', () => {
  const orphan = profile({ id: 'b', targetCalories: 3000, sharedPlanWith: 'x' })
  assert.deepEqual([...planPortions([orphan], null)], [['x', 1]])
  assert.equal(portionScale(0, 2000), 1)
  assert.equal(portionScale(2000, 0), 1)
  assert.equal(portionScale(Number.NaN, 2000), 1)
})

test('масштабована кількість округлюється вгору до зручного кроку', () => {
  assert.equal(convenientAmount(0.625, 'шт'), 1)
  assert.equal(convenientAmount(1.25, null), 1.5)
  assert.equal(convenientAmount(0.75, 'ст. л.'), 1)
  assert.equal(convenientAmount(112.5, 'г'), 113)
  assert.equal(convenientAmount(1.25, 'зубч.'), 2)
  assert.equal(convenientAmount(0.1 + 0.2, 'мл'), 1)
  assert.equal(convenientAmount(0.3, 'кг'), 0.3)
})

test('кількість, що вже на кроці, округлення не міняє', () => {
  for (const [amount, unit] of [
    [1.5, 'шт'],
    [100, 'г'],
    [0, 'г'],
    [2, null],
    [3, 'зубч.'],
  ] as const) {
    assert.equal(convenientAmount(amount, unit), amount)
  }
})

test('коефіцієнт множить кількості, а не позиції без кількості', () => {
  const egg = withIngredients('egg', [
    { name: 'яйця', amount: 1, unit: 'шт' },
    { name: 'кабачок', amount: 150, unit: 'г' },
    'сіль до смаку',
  ])
  const { withQty, noQty } = aggregatePlans(
    [{ ownerId: 'a', meals: [egg] }],
    new Map([['a', 1.25]]),
  )
  assert.deepEqual(
    withQty.map((item) => [item.key, item.amount]),
    [
      ['q:кабачок|г', 188],
      ['q:яйця|шт', 1.5],
    ],
  )
  assert.equal(only(noQty).amount, null)
})

test('план без їдців у список не потрапляє', () => {
  const items = aggregatePlans(
    [{ ownerId: 'other', meals: [onion] }],
    planPortions([profile({ id: 'a' })], null),
  )
  assert.equal(items.withQty.length, 0)
  assert.equal(items.noQty.length, 0)
})

test('кількість їдців не міняє ключі позицій і не множить позиції без кількості', () => {
  const plan = [{ ownerId: 'a', meals: [onion] }]
  const one = aggregatePlans(plan, new Map([['a', 1]]))
  const three = aggregatePlans(plan, new Map([['a', 3]]))

  assert.deepEqual(
    [...three.withQty, ...three.noQty].map((item) => item.key),
    [...one.withQty, ...one.noQty].map((item) => item.key),
  )
  assert.equal(only(three.noQty).amount, null)
})

test('відбиток не залежить від порядку рядків із бази', () => {
  const a = planFingerprint([
    { slotId: 's1', mealId: 'm1' },
    { slotId: 's2', mealId: 'm2' },
  ])
  const b = planFingerprint([
    { slotId: 's2', mealId: 'm2' },
    { slotId: 's1', mealId: 'm1' },
  ])
  assert.equal(
    a,
    b,
    'Два пристрої читають ті самі рядки в різному порядку — відбиток один.',
  )
})

test('однаковий тиждень дає однаковий відбиток попри різні рядки week_plan', () => {
  const slots = [
    { slotId: 's1', mealId: 'm1' },
    { slotId: 's2', mealId: 'm2' },
  ]
  assert.equal(planFingerprint(slots), planFingerprint([...slots].reverse()))
})

test('інша страва в клітинці — інший відбиток', () => {
  const before = planFingerprint([{ slotId: 's1', mealId: 'm1' }])
  const after = planFingerprint([{ slotId: 's1', mealId: 'm2' }])
  assert.notEqual(before, after)
})

test('інша клітинка з тією самою стравою — інший відбиток', () => {
  assert.notEqual(
    planFingerprint([{ slotId: 's1', mealId: 'm1' }]),
    planFingerprint([{ slotId: 's2', mealId: 'm1' }]),
    'Межа між складниками справжня: («s1», «m1 s2») не має збігтися з («s1 m1», «s2»).',
  )
  assert.notEqual(
    planFingerprint([
      { slotId: 's1', mealId: 'm1' },
      { slotId: 's2', mealId: 'm2' },
    ]),
    planFingerprint([
      { slotId: 's1', mealId: 'm1 s2' },
      { slotId: '', mealId: 'm2' },
    ]),
  )
})

test('відбиток — короткий uuid, а не весь перелік клітинок', () => {
  const many = Array.from({ length: 28 }, (_, i) => ({
    slotId: 'slot-' + i,
    mealId: 'meal-' + i,
  }))
  assert.match(
    planFingerprint(many),
    /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  )
})

test('без плану відбиток порожній', () => {
  assert.equal(
    planFingerprint([]),
    '',
    'Порожній рядок нікуди не пишеться: `fingerprint` має CHECK на непорожнє.',
  )
})

test('відбиток спільний на сім’ю: зміна в одного скидає весь список', () => {
  const before = planFingerprint([
    { slotId: 'p1-s1', mealId: 'm1' },
    { slotId: 'p2-s1', mealId: 'm2' },
  ])
  const after = planFingerprint([
    { slotId: 'p1-s1', mealId: 'm1' },
    { slotId: 'p2-s1', mealId: 'm3' },
  ])
  assert.notEqual(before, after)
})
