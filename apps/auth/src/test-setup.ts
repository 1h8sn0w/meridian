import { randomBytes } from 'node:crypto'
import { mock } from 'node:test'
import type { TestContext } from 'node:test'
import { memoryAdapter } from 'better-auth/adapters/memory'
import { authOptions, createAuth } from './auth.ts'
import type { Auth, SignUpMode, SocialProviders } from './auth.ts'
import type { Mailer } from './mailer.ts'

export const APP_URL = 'https://meridian.example'

export const CREDENTIALS = {
  email: 'user@example.com',
  password: 'password-123',
}

export interface StoredAccount {
  userId: string
  providerId: string
  password?: string | null
  accessToken?: string | null
  refreshToken?: string | null
  idToken?: string | null
  accessTokenExpiresAt?: Date | null
  refreshTokenExpiresAt?: Date | null
}

interface StoredKey {
  id: string
  expiresAt?: Date | null
}

export function setup({
  familyId = null,
  mode = 'open',
  appUrl = APP_URL,
  socialProviders = {},
  mailer = null,
}: {
  familyId?: string | null
  mode?: SignUpMode
  appUrl?: string
  socialProviders?: SocialProviders
  mailer?: Mailer | null
} = {}) {
  const db = {
    user: [] as Array<{ id: string; email: string; emailVerified: boolean }>,
    session: [] as Array<{ userId: string }>,
    account: [] as StoredAccount[],
    verification: [],
    jwks: [] as StoredKey[],
  }
  const secret = randomBytes(32).toString('hex')
  const withMode = (signUpMode: SignUpMode, letters = mailer) =>
    createAuth(
      authOptions(
        { appUrl, secret, signUp: signUpMode, socialProviders },
        memoryAdapter(db),
        async () => familyId,
        letters,
      ),
    )
  return { auth: withMode(mode), withMode, db }
}

let nextIp = 0

export function clientIp(): string {
  nextIp += 1
  return `203.0.113.${nextIp}`
}

export function request(
  auth: Auth,
  path: string,
  {
    body,
    cookie = '',
    ip = clientIp(),
    appUrl = APP_URL,
    origin = appUrl,
    locale = 'uk',
  }: {
    body?: object
    cookie?: string
    ip?: string
    appUrl?: string
    origin?: string
    locale?: string
  } = {},
): Promise<Response> {
  return auth.handler(
    new Request(`${appUrl}/auth${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(cookie === '' ? {} : { cookie }),
        origin,
        'x-real-ip': ip,
        'accept-language': locale,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  )
}

export function post(
  auth: Auth,
  path: string,
  body: object,
  options: {
    ip?: string
    appUrl?: string
    origin?: string
    locale?: string
  } = {},
): Promise<Response> {
  return request(auth, path, { ...options, body })
}

export function cookiesOf(response: Response, previous = ''): string {
  const jar = new Map(
    previous
      .split('; ')
      .filter(Boolean)
      .map((pair) => [pair.slice(0, pair.indexOf('=')), pair] as const),
  )
  for (const line of response.headers.getSetCookie()) {
    const pair = line.split(';')[0]!
    jar.set(pair.slice(0, pair.indexOf('=')), pair)
  }
  return [...jar.values()].join('; ')
}

export function passTime(t: TestContext, seconds: number) {
  mock.timers.enable({ apis: ['Date'], now: Date.now() + seconds * 1000 })
  t.after(() => mock.timers.reset())
}

export async function errorCode(response: Response): Promise<string> {
  return ((await response.json()) as { code: string }).code
}
