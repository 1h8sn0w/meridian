import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createTokenSource, readClaims } from './token.ts'

function jwt(claims: Record<string, unknown>) {
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url')
  return 'eyJhbGciOiJFZERTQSJ9.' + payload + '.sig'
}

const NOW = 1_800_000_000_000

function counting(exp: number) {
  let calls = 0
  const fetchToken = () => {
    calls += 1
    return Promise.resolve(jwt({ sub: 'user-1', exp, n: calls }))
  }
  return { fetchToken, calls: () => calls }
}

test('claims токена: sub, email, family_id і exp у мілісекундах', () => {
  assert.deepEqual(
    readClaims(
      jwt({
        sub: 'user-1',
        email: 'user@example.com',
        family_id: 'family-1',
        exp: 1_800_000_900,
      }),
    ),
    {
      sub: 'user-1',
      email: 'user@example.com',
      familyId: 'family-1',
      expiresAt: 1_800_000_900_000,
    },
  )
})

test('без сім’ї claim відсутній, а зіпсований токен не читається', () => {
  assert.equal(readClaims(jwt({ sub: 'user-1' }))?.familyId, null)
  assert.equal(readClaims(jwt({ family_id: '' }))?.familyId, null)
  assert.equal(readClaims('not-a-token'), null)
  assert.equal(readClaims('a.!!!.c'), null)
})

test('кілька одночасних запитів чекають один /auth/token', async () => {
  const { fetchToken, calls } = counting(NOW / 1000 + 900)
  const source = createTokenSource(fetchToken, () => NOW)
  const [a, b, c] = await Promise.all([
    source.get(),
    source.get(),
    source.get(),
  ])
  assert.equal(calls(), 1)
  assert.equal(a.token, b.token)
  assert.equal(b.token, c.token)
})

test('токен береться з кешу, поки до exp більше хвилини, а потім оновлюється', async () => {
  const exp = NOW / 1000 + 900
  const { fetchToken, calls } = counting(exp)
  let now = NOW
  const source = createTokenSource(fetchToken, () => now)
  await source.get()
  now = exp * 1000 - 61_000
  await source.get()
  assert.equal(calls(), 1)
  now = exp * 1000 - 60_000
  await source.get()
  assert.equal(calls(), 2)
})

test('invalidate забуває токен: наступний запит іде на сервер', async () => {
  const { fetchToken, calls } = counting(NOW / 1000 + 900)
  const source = createTokenSource(fetchToken, () => NOW)
  await source.get()
  source.invalidate()
  await source.get()
  assert.equal(calls(), 2)
})

test('токен, що прийшов після invalidate, не потрапляє в кеш', async () => {
  const { fetchToken, calls } = counting(NOW / 1000 + 900)
  const source = createTokenSource(fetchToken, () => NOW)
  const old = source.get()
  source.invalidate()
  await old
  await source.get()
  assert.equal(calls(), 2)
})

test('невдалий запит не лишається в кеші', async () => {
  let fail = true
  const source = createTokenSource(
    () =>
      fail
        ? Promise.reject(new TypeError('Failed to fetch'))
        : Promise.resolve(jwt({ sub: 'user-1', exp: NOW / 1000 + 900 })),
    () => NOW,
  )
  await assert.rejects(source.get(), TypeError)
  fail = false
  assert.equal((await source.get()).claims.sub, 'user-1')
})
