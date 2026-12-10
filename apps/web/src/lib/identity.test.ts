import { test } from 'node:test'
import assert from 'node:assert/strict'

import { AuthApiError } from './auth-api.ts'
import { IDENTITY_KEY, readIdentity, restoreIdentity } from './identity.ts'

function memoryStorage(initial?: unknown) {
  const items = new Map<string, string>()
  if (initial !== undefined) items.set(IDENTITY_KEY, JSON.stringify(initial))
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  }
}

const cached = {
  userId: 'user-1',
  email: 'user@example.com',
  familyId: 'family-1',
}

const failing = (error: unknown) => ({ get: () => Promise.reject(error) })

test('сесія жива — особа з токена й запам’ятовується для офлайн-старту', async () => {
  const storage = memoryStorage()
  const source = {
    get: () =>
      Promise.resolve({
        token: 't',
        claims: {
          sub: 'user-1',
          email: 'user@example.com',
          familyId: 'family-1',
          expiresAt: null,
        },
      }),
  }
  assert.deepEqual(await restoreIdentity(source, storage), cached)
  assert.deepEqual(readIdentity(storage), cached)
})

test('без мережі застосунок стартує зі збереженою особою', async () => {
  const storage = memoryStorage(cached)
  assert.deepEqual(
    await restoreIdentity(failing(new TypeError('Failed to fetch')), storage),
    cached,
  )
})

test('сервер входу лежить (5xx) — теж збережена особа, а не вихід', async () => {
  const storage = memoryStorage(cached)
  assert.deepEqual(
    await restoreIdentity(
      failing(new AuthApiError(502, undefined, 'x')),
      storage,
    ),
    cached,
  )
})

test('401 — сесії немає: вихід і кеш особи стерто', async () => {
  const storage = memoryStorage(cached)
  assert.equal(
    await restoreIdentity(
      failing(new AuthApiError(401, undefined, 'Unauthorized')),
      storage,
    ),
    null,
  )
  assert.equal(storage.items.size, 0)
})

test('зіпсований кеш особи не вважається входом', () => {
  assert.equal(readIdentity(memoryStorage({ userId: '' })), null)
  assert.equal(readIdentity(memoryStorage({ userId: 'u', email: 1 })), null)
  const broken = memoryStorage()
  broken.items.set(IDENTITY_KEY, '{')
  assert.equal(readIdentity(broken), null)
  assert.deepEqual(
    readIdentity(memoryStorage({ userId: 'u', email: null, familyId: null })),
    { userId: 'u', email: null, familyId: null },
  )
})
