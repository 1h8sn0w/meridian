import { mock, test } from 'node:test'
import assert from 'node:assert/strict'
import { UpdateType } from '@powersync/web'
import type { CommonPowerSyncDatabase, CrudEntry } from '@powersync/web'
import { AuthApiError } from '../auth-api.ts'
import { createRest } from '../rest.ts'
import type { Rest } from '../rest.ts'
import type { IssuedToken } from '../token.ts'

import { applyCrudEntry, createConnector } from './connector.ts'

type Call = {
  method: 'upsert' | 'update'
  table: string
  row: unknown
  id?: string
}

function fakeRest(code?: string) {
  const calls: Array<Call> = []
  const result = { error: code ? { code, message: code } : null }
  const rest = {
    upsert: (table: string, row: unknown) => {
      calls.push({ method: 'upsert', table, row })
      return Promise.resolve(result)
    },
    update: (table: string, id: string, row: unknown) => {
      calls.push({ method: 'update', table, row, id })
      return Promise.resolve(result)
    },
  } as unknown as Rest
  return { rest, calls }
}

const entry = (
  op: UpdateType,
  table: string,
  opData?: Record<string, unknown>,
): CrudEntry => ({ op, table, id: 'row-1', opData }) as CrudEntry

test('PUT знімає позначку видалення з рядка, що вже лежить на сервері', async () => {
  const { rest, calls } = fakeRest()
  await applyCrudEntry(rest, entry(UpdateType.PUT, 'meal', { name: 'Омлет' }))
  assert.deepEqual(calls, [
    {
      method: 'upsert',
      table: 'meal',
      row: { deleted_at: null, name: 'Омлет', id: 'row-1' },
    },
  ])
})

test('PUT з власним deleted_at передає саме його', async () => {
  const { rest, calls } = fakeRest()
  const deletedAt = '2026-01-01T00:00:00.000Z'
  await applyCrudEntry(
    rest,
    entry(UpdateType.PUT, 'meal', { deleted_at: deletedAt }),
  )
  assert.deepEqual(calls[0].row, { deleted_at: deletedAt, id: 'row-1' })
})

test('вивантаження не шле часових позначок і повертає jsonb та boolean у типи Postgres', async () => {
  const { rest, calls } = fakeRest()
  await applyCrudEntry(
    rest,
    entry(UpdateType.PATCH, 'meal', {
      created_at: '2026-01-01',
      updated_at: '2026-01-02',
      ingredients: '["яйце",{"name":"молоко","amount":100,"unit":"мл"}]',
      calories_approx: 1,
      gerd: 0,
      source_issues: null,
      calories: 250,
    }),
  )
  assert.deepEqual(calls, [
    {
      method: 'update',
      table: 'meal',
      row: {
        ingredients: ['яйце', { name: 'молоко', amount: 100, unit: 'мл' }],
        calories_approx: true,
        gerd: false,
        source_issues: null,
        calories: 250,
      },
      id: 'row-1',
    },
  ])
})

test('JSON-рядок, що не розбирається, їде як є, а не порожнім масивом', async () => {
  const { rest, calls } = fakeRest()
  await applyCrudEntry(
    rest,
    entry(UpdateType.PATCH, 'recipe', { steps: 'не json' }),
  )
  assert.deepEqual(calls[0].row, { steps: 'не json' })
})

test('локальний DELETE стає м’яким видаленням', async () => {
  const { rest, calls } = fakeRest()
  await applyCrudEntry(rest, entry(UpdateType.DELETE, 'meal_pref'))
  assert.equal(calls[0].method, 'update')
  assert.equal(calls[0].id, 'row-1')
  const { deleted_at } = calls[0].row as { deleted_at: string }
  assert.equal(new Date(deleted_at).toISOString(), deleted_at)
})

function fakeDatabase(crud: Array<CrudEntry>) {
  const complete = mock.fn(() => Promise.resolve())
  const database = {
    getNextCrudTransaction: () => Promise.resolve({ crud, complete }),
  } as unknown as CommonPowerSyncDatabase
  return { database, complete }
}

const ignore = () => undefined

test('запис, який сервер не прийме ніколи, відкидається з гучним логом, щоб не блокувати чергу', async (t) => {
  const logged = t.mock.method(console, 'error', ignore)
  for (const code of ['22P02', '23514', '42501']) {
    const { rest } = fakeRest(code)
    const { database, complete } = fakeDatabase([
      entry(UpdateType.PATCH, 'meal'),
    ])
    await createConnector(rest, noToken, '', ignore).uploadData(database)
    assert.equal(complete.mock.callCount(), 1, code)
  }
  assert.equal(logged.mock.callCount(), 3)
})

test('відкинута зміна доходить до інтерфейсу з таблицею, операцією й кодом', async (t) => {
  t.mock.method(console, 'error', ignore)
  const { rest } = fakeRest('23505')
  const { database } = fakeDatabase([entry(UpdateType.PUT, 'meal_pref')])
  const rejected = mock.fn()
  await createConnector(rest, noToken, '', rejected).uploadData(database)
  assert.deepEqual(rejected.mock.calls[0]?.arguments, [
    { table: 'meal_pref', op: UpdateType.PUT, code: '23505', message: '23505' },
  ])
})

test('прийнята сервером транзакція звітує кількість відправлених змін, відкинута — ні', async (t) => {
  t.mock.method(console, 'error', ignore)
  const accepted = fakeDatabase([
    entry(UpdateType.PUT, 'meal'),
    entry(UpdateType.PATCH, 'meal'),
  ])
  const sent = mock.fn()
  await createConnector(fakeRest().rest, noToken, '', ignore, sent).uploadData(
    accepted.database,
  )
  assert.deepEqual(sent.mock.calls[0]?.arguments, [2])

  const dropped = fakeDatabase([entry(UpdateType.PUT, 'meal_pref')])
  await createConnector(
    fakeRest('23505').rest,
    noToken,
    '',
    ignore,
    sent,
  ).uploadData(dropped.database)
  assert.equal(sent.mock.callCount(), 1)
})

test('тимчасова помилка лишає транзакцію в черзі на повтор і нічого не відкидає', async () => {
  const { rest } = fakeRest('PGRST000')
  const { database, complete } = fakeDatabase([entry(UpdateType.PATCH, 'meal')])
  const rejected = mock.fn()
  await assert.rejects(
    createConnector(rest, noToken, '', rejected).uploadData(database),
  )
  assert.equal(complete.mock.callCount(), 0)
  assert.equal(rejected.mock.callCount(), 0)
})

function restAnswering(reply: () => Promise<Response>) {
  const source = {
    get: () =>
      Promise.resolve({
        token: 'jwt',
        claims: { sub: null, email: null, familyId: null, expiresAt: null },
      }),
    invalidate: ignore,
  }
  return createRest('https://app.example.com', source, reply)
}

const answer = (status: number, body: string) => () =>
  Promise.resolve(new Response(body, { status }))

test('мережа, 5xx і відповідь без JSON лишають зміну в черзі, навіть з кодом 23xxx у тілі', async () => {
  const replies = [
    () => Promise.reject(new TypeError('Failed to fetch')),
    answer(500, '{"code":"23505","message":"збій"}'),
    answer(502, '<html>23505</html>'),
    answer(502, ''),
    answer(500, 'null'),
    answer(404, ''),
    answer(200, '<!doctype html>'),
  ]
  for (const reply of replies) {
    const { database, complete } = fakeDatabase([
      entry(UpdateType.PATCH, 'meal'),
    ])
    const rejected = mock.fn()
    await assert.rejects(
      createConnector(restAnswering(reply), noToken, '', rejected).uploadData(
        database,
      ),
    )
    assert.equal(complete.mock.callCount(), 0)
    assert.equal(rejected.mock.callCount(), 0)
  }
})

test('відмова PostgREST з кодом обмеження знімає зміну з черги', async (t) => {
  t.mock.method(console, 'error', ignore)
  const { database, complete } = fakeDatabase([entry(UpdateType.PUT, 'meal')])
  const rejected = mock.fn()
  await createConnector(
    restAnswering(answer(409, '{"code":"23505","message":"дубль"}')),
    noToken,
    '',
    rejected,
  ).uploadData(database)
  assert.equal(complete.mock.callCount(), 1)
  assert.deepEqual(rejected.mock.calls[0]?.arguments, [
    { table: 'meal', op: UpdateType.PUT, code: '23505', message: 'дубль' },
  ])
})

const issued = (token: IssuedToken) => ({ get: () => Promise.resolve(token) })

const noToken = {
  get: () => Promise.reject(new AuthApiError(401, undefined, 'Unauthorized')),
}

test('без сесії конектор не під’єднується, а не падає', async () => {
  assert.equal(
    await createConnector(
      fakeRest().rest,
      noToken,
      'https://sync',
      ignore,
    ).fetchCredentials(),
    null,
  )
})

test('мережева помилка токена не вважається виходом: PowerSync повторить сам', async () => {
  const offline = {
    get: () => Promise.reject(new TypeError('Failed to fetch')),
  }
  await assert.rejects(
    createConnector(
      fakeRest().rest,
      offline,
      'https://sync',
      ignore,
    ).fetchCredentials(),
    TypeError,
  )
})

test('токен і його exp ідуть у PowerSync, щоб SDK оновив його заздалегідь', async () => {
  const token = {
    token: 'jwt',
    claims: {
      sub: 'user-1',
      email: null,
      familyId: 'family-1',
      expiresAt: 1_800_000_000_000,
    },
  }
  assert.deepEqual(
    await createConnector(
      fakeRest().rest,
      issued(token),
      'https://sync',
      ignore,
    ).fetchCredentials(),
    {
      endpoint: 'https://sync',
      token: 'jwt',
      expiresAt: new Date(1_800_000_000_000),
    },
  )
})
