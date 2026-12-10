import assert from 'node:assert/strict'
import { test } from 'node:test'
import { schemaDrift, SchemaDriftError } from './startup.ts'

const emptyPlan = {
  toBeCreated: [],
  toBeAdded: [],
  toBeAddedIndexes: [],
  unsafeChanges: [],
  schemaProblems: [],
}

test('схема без розбіжностей не дає жодного рядка', () => {
  assert.deepEqual(schemaDrift(emptyPlan), [])
})

test('кожна розбіжність схеми з конфігом стає окремим рядком пояснення', () => {
  const drift = schemaDrift({
    ...emptyPlan,
    toBeCreated: [{ table: 'jwks', fields: {}, order: 1 }],
    toBeAdded: [
      {
        table: 'user',
        fields: { banned: { type: 'boolean' }, role: { type: 'string' } },
        order: 0,
      },
    ],
    toBeAddedIndexes: [
      {
        table: 'session',
        name: 'session_userId_idx',
        index: { fields: ['userId'] } as never,
      },
    ],
  })

  assert.deepEqual(drift, [
    'немає таблиці jwks',
    'у таблиці user бракує колонок: banned, role',
    'у таблиці session бракує індексу session_userId_idx',
  ])
})

test('помилка розбіжності каже, де взяти SQL для нової міграції', () => {
  const { message } = new SchemaDriftError(['немає таблиці jwks'])
  assert.match(message, /схема authn не збігається/)
  assert.match(message, /- немає таблиці jwks/)
  assert.match(message, /pnpm --filter @meridian\/auth schema/)
})
