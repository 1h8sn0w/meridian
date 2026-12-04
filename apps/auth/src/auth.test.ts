import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { memoryAdapter } from 'better-auth/adapters/memory'
import {
  addUser,
  AUDIENCE,
  authOptions,
  createAuth,
  KEY_GRACE_SECONDS,
  KEY_ROTATION_SECONDS,
  readAuthEnv,
  SESSION_LIFETIME_SECONDS,
} from './auth.ts'
import type { Auth, SignUpMode } from './auth.ts'
import { ensureSigningKey } from './startup.ts'

const APP_URL = 'https://meridian.example'
const DAY_MS = 24 * 60 * 60 * 1000

interface StoredKey {
  id: string
  expiresAt?: Date | null
}

function setup({
  familyId = null,
  mode = 'open',
  appUrl = APP_URL,
}: {
  familyId?: string | null
  mode?: SignUpMode
  appUrl?: string
} = {}) {
  const db = {
    user: [],
    session: [],
    account: [],
    verification: [],
    jwks: [] as StoredKey[],
  }
  const secret = randomBytes(32).toString('hex')
  const withMode = (signUpMode: SignUpMode) =>
    createAuth(
      authOptions(
        { appUrl, secret, signUp: signUpMode },
        memoryAdapter(db),
        async () => familyId,
      ),
    )
  return { auth: withMode(mode), withMode, db }
}

let nextIp = 0

function clientIp(): string {
  nextIp += 1
  return `203.0.113.${nextIp}`
}

function post(
  auth: Auth,
  path: string,
  body: object,
  {
    ip = clientIp(),
    appUrl = APP_URL,
    origin = appUrl,
  }: { ip?: string; appUrl?: string; origin?: string } = {},
): Promise<Response> {
  return auth.handler(
    new Request(`${appUrl}/auth${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin,
        'x-real-ip': ip,
      },
      body: JSON.stringify(body),
    }),
  )
}

const CREDENTIALS = { email: 'user@example.com', password: 'password-123' }

async function errorCode(response: Response): Promise<string> {
  return ((await response.json()) as { code: string }).code
}

async function newOAuthUser(auth: Auth) {
  const { internalAdapter } = await auth.$context
  const { user } = await internalAdapter.createOAuthUser(
    { email: 'oauth@example.com', name: '', emailVerified: true },
    { providerId: 'github', accountId: '1' },
  )
  return user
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
    (await issueToken(setup({ familyId }).auth)).payload.family_id,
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
      signUp: 'open',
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

test('DISABLE_SIGNUP закриває реєстрацію поштою і будь-якого нового користувача, зокрема через OAuth', async () => {
  const { auth } = setup({ mode: 'closed' })
  const response = await post(auth, '/sign-up/email', {
    ...CREDENTIALS,
    name: '',
  })
  assert.equal(response.status, 400)
  assert.equal(await errorCode(response), 'EMAIL_PASSWORD_SIGN_UP_DISABLED')
  await assert.rejects(newOAuthUser(auth), {
    body: { code: 'SIGN_UP_DISABLED', message: 'Sign up is disabled' },
  })
})

test('DISABLE_EMAIL_SIGNUP закриває лише пошту: новий користувач через OAuth створюється', async () => {
  const { auth } = setup({ mode: 'oauth-only' })
  const response = await post(auth, '/sign-up/email', {
    ...CREDENTIALS,
    name: '',
  })
  assert.equal(await errorCode(response), 'EMAIL_PASSWORD_SIGN_UP_DISABLED')
  assert.equal((await newOAuthUser(auth)).email, 'oauth@example.com')
})

test('addUser заводить акаунт при закритій реєстрації, і з виданим паролем можна ввійти', async () => {
  const { auth, withMode } = setup({ mode: 'closed' })
  const password = await addUser(withMode('open'), CREDENTIALS.email)
  assert.equal(password.length, 24)
  const response = await post(auth, '/sign-in/email', {
    email: CREDENTIALS.email,
    password,
  })
  assert.equal(response.status, 200)
})

test('четверта спроба входу за 10 секунд з однієї адреси отримує 429, інша адреса рахується окремо', async () => {
  const { auth } = setup()
  const ip = clientIp()
  const statuses = []
  for (let attempt = 0; attempt < 4; attempt += 1) {
    statuses.push(
      (await post(auth, '/sign-in/email', CREDENTIALS, { ip })).status,
    )
  }
  assert.deepEqual(statuses, [401, 401, 401, 429])
  assert.equal((await post(auth, '/sign-in/email', CREDENTIALS)).status, 401)
})

test('сесія живе 90 днів у cookie HttpOnly, Secure на https і SameSite=Lax', async () => {
  const { auth, db } = setup()
  const response = await post(auth, '/sign-up/email', {
    ...CREDENTIALS,
    name: '',
  })
  assert.equal(response.status, 200)
  const session = response.headers
    .getSetCookie()
    .find((line) => line.startsWith('__Secure-better-auth.session_token='))
  assert.ok(session, 'cookie сесії')
  assert.match(session, /; HttpOnly/i)
  assert.match(session, /; Secure/i)
  assert.match(session, /; SameSite=Lax/i)
  const { expiresAt } = db.session[0] as unknown as { expiresAt: Date }
  const ttl = expiresAt.getTime() - Date.now()
  assert.ok(Math.abs(ttl - SESSION_LIFETIME_SECONDS * 1000) < 60_000)
})

test('на http cookie сесії без Secure, інакше браузер її не збереже', async () => {
  const appUrl = 'http://10.0.0.5:8100'
  const response = await post(
    setup({ appUrl }).auth,
    '/sign-up/email',
    { ...CREDENTIALS, name: '' },
    { appUrl },
  )
  const session = response.headers
    .getSetCookie()
    .find((line) => line.startsWith('better-auth.session_token='))
  assert.ok(session, 'cookie сесії')
  assert.doesNotMatch(session, /; Secure/i)
})

test('запит із чужим Origin отримує 403', async () => {
  const { auth } = setup()
  const response = await post(auth, '/sign-in/email', CREDENTIALS, {
    origin: 'https://attacker.example',
  })
  assert.equal(response.status, 403)
})

test('пароль із 9 символів не приймається', async () => {
  const { auth } = setup()
  const response = await post(auth, '/sign-up/email', {
    ...CREDENTIALS,
    password: '123456789',
    name: '',
  })
  assert.equal(await errorCode(response), 'PASSWORD_TOO_SHORT')
})

test('readAuthEnv: DISABLE_SIGNUP сильніший за DISABLE_EMAIL_SIGNUP, а значення не true/false зупиняє старт', () => {
  const base = {
    APP_URL,
    DATABASE_URL: 'postgresql://meridian_auth@db/postgres',
    BETTER_AUTH_SECRET: 's',
  }
  const mode = (flags: Record<string, string>) =>
    readAuthEnv({ ...base, ...flags }).signUp
  assert.equal(mode({}), 'open')
  assert.equal(
    mode({ DISABLE_SIGNUP: 'false', DISABLE_EMAIL_SIGNUP: '' }),
    'open',
  )
  assert.equal(mode({ DISABLE_EMAIL_SIGNUP: 'true' }), 'oauth-only')
  assert.equal(
    mode({ DISABLE_SIGNUP: 'true', DISABLE_EMAIL_SIGNUP: 'false' }),
    'closed',
  )
  assert.throws(
    () => mode({ DISABLE_SIGNUP: 'yes', DISABLE_EMAIL_SIGNUP: 'True' }),
    /DISABLE_SIGNUP, DISABLE_EMAIL_SIGNUP/,
  )
})
