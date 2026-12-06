import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'

import { generateWeek } from './generator.ts'
import { mealsForPortion } from './profile.ts'
import { parseStarterSet } from './starter-set.ts'
import { SEEDS, seeded, weekViolations } from './test-support.ts'
import { MEAL_TYPES, PORTION_LETTERS } from './types.ts'
import type { Meal } from './types.ts'

const MAX_PHOTO_BYTES = 200_000
const MAX_PHOTOS_BYTES = 3_000_000

const parsed = parseStarterSet(
  JSON.parse(
    readFileSync(
      new URL('../../../infra/demo-set.json', import.meta.url),
      'utf8',
    ),
  ),
)
if (!parsed.ok) throw new Error(parsed.error)
const MEALS = parsed.set.meals

const photoFile = (path: string) =>
  new URL('../../../apps/web/public' + path, import.meta.url)

test('демо-набір: кожна страва заповнена повністю й має джерело', () => {
  for (const meal of MEALS) {
    const at = meal.key
    for (const letter of PORTION_LETTERS) {
      assert.ok(
        Object.values(meal.nutrition[letter]).every((value) => value !== null),
        at + ': цифри порції ' + letter,
      )
    }
    assert.match(meal.sourceUrl ?? '', /^https:\/\//, at + ': sourceUrl')
    assert.ok(meal.portions.length > 0, at + ': portions')
    const measured = meal.ingredients.filter(
      (entry) => typeof entry !== 'string',
    )
    assert.ok(measured.length >= 3, at + ': інгредієнти з кількістю')
    for (const entry of measured) {
      assert.ok(
        entry.amount !== undefined && entry.unit !== undefined,
        at + ': ' + entry.name + ' без amount/unit',
      )
    }
    assert.ok(meal.recipe, at + ': recipe')
    assert.ok(meal.recipe.steps.length >= 2, at + ': steps')
    assert.notEqual(meal.recipe.prepTime, null, at + ': prepTime')
    assert.notEqual(meal.recipe.servings, null, at + ': servings')
    assert.match(meal.recipe.photoPath ?? '', /^\/demo-photos\//, at)
  }
})

test('демо-набір: фото на місці, кожне й разом у межах розміру', () => {
  const paths = MEALS.map((meal) => meal.recipe?.photoPath ?? '')
  assert.equal(new Set(paths).size, paths.length, 'фото не повторюються')
  let total = 0
  for (const path of paths) {
    const size = statSync(photoFile(path)).size
    assert.ok(size <= MAX_PHOTO_BYTES, path + ': ' + size + ' байт')
    total += size
  }
  assert.ok(total <= MAX_PHOTOS_BYTES, 'разом ' + total + ' байт')
})

test('демо-набір: кожне фото має автора й ліцензію в CREDITS.md', () => {
  const credits = readFileSync(photoFile('/demo-photos/CREDITS.md'), 'utf8')
  for (const meal of MEALS) {
    const file = (meal.recipe?.photoPath ?? '').split('/').pop() ?? ''
    const line = credits.split('\n').find((row) => row.includes(file))
    assert.ok(line, file + ' немає в CREDITS.md')
    assert.match(line, /CC0|CC BY|Public domain/i, file + ': ліцензія')
  }
})

test('демо-набір: генератор будує повний тиждень у типовому коридорі на обох порціях', () => {
  for (const letter of PORTION_LETTERS) {
    const pool: Array<Meal> = mealsForPortion(
      MEALS.map((meal) => ({ ...meal, id: meal.key })),
      letter,
    )
    for (const seed of SEEDS) {
      const result = generateWeek(pool, { random: seeded(seed) })
      assert.ok(result.ok, letter + '/' + seed)
      assert.deepEqual(weekViolations(result), [], letter + '/' + seed)
      assert.deepEqual(result.warnings, [], letter + '/' + seed)
    }
  }
})

test('демо-набір: на заміну в кожному слоті лишається вибір', () => {
  for (const type of MEAL_TYPES) {
    const count = MEALS.filter((meal) => meal.type === type).length
    assert.ok(count >= 5, type + ': ' + count)
  }
})
