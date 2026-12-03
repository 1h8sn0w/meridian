import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { memoryAdapter } from 'better-auth/adapters/memory'
import {
  AUDIENCE,
  authOptions,
  createAuth,
  KEY_GRACE_SECONDS,
  KEY_ROTATION_SECONDS,
  readAuthEnv,
} from './auth.ts'
import type { Auth } from './auth.ts'
import { ensureSigningKey } from './startup.ts'

const APP_URL = 'https://meridian.example'
const DAY_MS = 24 * 60 * 60 * 1000

interface StoredKey {
  id: string
  expiresAt?: Date | null
}

function setup(familyId: string | null = null) {
  const db = {
    user: [],
    session: [],
    account: [],
    verification: [],
    jwks: [] as StoredKey[],
  }
  const auth = createAuth(
    authOptions(
      { appUrl: APP_URL, secret: randomBytes(32).toString('hex') },
      memoryAdapter(db),
      async () => familyId,
    ),
  )
  return { auth, db }
}

async function signUp(auth: Auth): Promise<Headers> {
  const response = await auth.api.signUpEmail({
    body: {
      email: 'user@example.com',
      password: 'password-123',
      name: 'Користувач 1',
    },
    asResponse: true,
  })
  assert.equal(response.status, 200)
  const cookie = response.headers
    .getSetCookie()
    .map((line) => line.split(';')[0])
    .join('; ')
  return new Headers({ cookie })
}

function decode(token: string) {
  const [header, payload] = token
    .split('.')
    .slice(0, 2)
    .map((part) => JSON.parse(Buffer.from(part, 'base64url').toString()))
  return { header, payload }
}

async function issueToken(auth: Auth) {
  const { token } = await auth.api.getToken({ headers: await signUp(auth) })
  return decode(token)
}

test('токен підписано EdDSA з kid для PostgREST і PowerSync, аудиторія meridian, живе 15 хвилин', async () => {
  const { auth } = setup()
  const { header, payload } = await issueToken(auth)

  assert.equal(header.alg, 'EdDSA')
  assert.ok(header.kid)
  assert.equal(payload.aud, AUDIENCE)
  assert.equal(payload.iss, APP_URL)
  assert.equal(payload.role, 'authenticated')
  assert.equal(payload.email, 'user@example.com')
  assert.ok(payload.sub)
  assert.equal(payload.exp - payload.iat, 15 * 60)
})

test('family_id потрапляє в токен лише тоді, коли користувач у сім’ї', async () => {
  const familyId = '7f2b8a4e-0d7c-4a8e-9a51-2c1f0e6b9d33'
  assert.equal(
    (await issueToken(setup(familyId).auth)).payload.family_id,
    familyId,
  )
  assert.equal('family_id' in (await issueToken(setup().auth)).payload, false)
})

test('ensureSigningKey випускає ключ до першого токена, і токен підписано саме ним', async () => {
  const { auth, db } = setup()
  assert.equal(db.jwks.length, 0)

  await ensureSigningKey(auth)
  assert.equal(db.jwks.length, 1)

  const { header } = await issueToken(auth)
  assert.equal(header.kid, db.jwks[0]!.id)
  assert.equal(db.jwks.length, 1)
})

test('ключ ротується раз на 90 днів, а прострочений лишається в JWKS ще добу', async () => {
  const { auth, db } = setup()
  await ensureSigningKey(auth)
  const first = db.jwks[0]!
  const ttl = first.expiresAt!.getTime() - Date.now()
  assert.ok(Math.abs(ttl - KEY_ROTATION_SECONDS * 1000) < 60_000)

  first.expiresAt = new Date(Date.now() - 60_000)
  await ensureSigningKey(auth)
  assert.equal(db.jwks.length, 2)
  const second = db.jwks.find((key) => key.id !== first.id)!
  assert.equal((await issueToken(auth)).header.kid, second.id)

  const kids = async () => (await auth.api.getJwks()).keys.map((key) => key.kid)
  assert.deepEqual((await kids()).sort(), [first.id, second.id].sort())

  first.expiresAt = new Date(Date.now() - KEY_GRACE_SECONDS * 1000 - DAY_MS)
  assert.deepEqual(await kids(), [second.id])
})

test('readAuthEnv називає всі відсутні змінні одразу', () => {
  assert.throws(
    () => readAuthEnv({ APP_URL: APP_URL }),
    /DATABASE_URL, BETTER_AUTH_SECRET/,
  )
  assert.deepEqual(
    readAuthEnv({
      APP_URL,
      DATABASE_URL: 'postgresql://meridian_auth@db/postgres',
      BETTER_AUTH_SECRET: 's',
    }),
    {
      appUrl: APP_URL,
      databaseUrl: 'postgresql://meridian_auth@db/postgres',
      secret: 's',
    },
  )
})

test('postgrest.pre_config тримає прострочений ключ стільки ж, скільки JWKS Better Auth', () => {
  const migration = readFileSync(
    new URL('../../../packages/db/migrations/0017_authn.sql', import.meta.url),
    'utf8',
  )
  const grace = migration.match(/"expiresAt" \+ interval '(\d+) days?'/)
  assert.ok(grace, 'вікно grace у postgrest.pre_config')
  assert.equal(Number(grace[1]) * 24 * 60 * 60, KEY_GRACE_SECONDS)
})
