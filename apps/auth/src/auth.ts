import { randomBytes } from 'node:crypto'
import { betterAuth } from 'better-auth'
import type { BetterAuthOptions } from 'better-auth'
import { APIError } from 'better-auth/api'
import { jwt } from 'better-auth/plugins'
import pg from 'pg'

const AUTH_SCHEMA = 'authn'
export const AUDIENCE = 'meridian'
export const TOKEN_LIFETIME = '15m'

const DAY_SECONDS = 24 * 60 * 60
export const KEY_ROTATION_SECONDS = 90 * DAY_SECONDS
export const KEY_GRACE_SECONDS = DAY_SECONDS
export const SESSION_LIFETIME_SECONDS = 90 * DAY_SECONDS

export type SignUpMode = 'open' | 'oauth-only' | 'closed'

export interface AuthEnv {
  appUrl: string
  databaseUrl: string
  secret: string
  signUp: SignUpMode
}

const FLAG_VALUES = ['', 'true', 'false']

export function readAuthEnv(env: NodeJS.ProcessEnv = process.env): AuthEnv {
  const missing = ['APP_URL', 'DATABASE_URL', 'BETTER_AUTH_SECRET'].filter(
    (name) => !env[name],
  )
  if (missing.length > 0) {
    throw new Error(`не задано змінні середовища: ${missing.join(', ')}`)
  }
  const invalid = ['DISABLE_SIGNUP', 'DISABLE_EMAIL_SIGNUP'].filter(
    (name) => !FLAG_VALUES.includes(env[name] ?? ''),
  )
  if (invalid.length > 0) {
    throw new Error(`очікується true або false: ${invalid.join(', ')}`)
  }
  return {
    appUrl: env.APP_URL!,
    databaseUrl: env.DATABASE_URL!,
    secret: env.BETTER_AUTH_SECRET!,
    signUp:
      env.DISABLE_SIGNUP === 'true'
        ? 'closed'
        : env.DISABLE_EMAIL_SIGNUP === 'true'
          ? 'oauth-only'
          : 'open',
  }
}

export function createPool(databaseUrl: string): pg.Pool {
  return new pg.Pool({
    connectionString: databaseUrl,
    options: `-c search_path=${AUTH_SCHEMA}`,
  })
}

export type FamilyLookup = (userId: string) => Promise<string | null>

export function familyLookup(pool: pg.Pool): FamilyLookup {
  return async (userId) => {
    const { rows } = await pool.query<{ family_id: string | null }>(
      'SELECT public.member_family_id($1) AS family_id',
      [userId],
    )
    return rows[0]?.family_id ?? null
  }
}

export async function tokenClaims(
  user: { id: string; email: string },
  lookupFamily: FamilyLookup,
): Promise<Record<string, string>> {
  const familyId = await lookupFamily(user.id)
  return {
    role: 'authenticated',
    email: user.email,
    ...(familyId ? { family_id: familyId } : {}),
  }
}

export function authOptions(
  env: Pick<AuthEnv, 'appUrl' | 'secret' | 'signUp'>,
  database: NonNullable<BetterAuthOptions['database']>,
  lookupFamily: FamilyLookup,
) {
  return {
    database,
    baseURL: env.appUrl,
    basePath: '/auth',
    secret: env.secret,
    trustedOrigins: [env.appUrl],
    telemetry: { enabled: false },
    emailAndPassword: {
      enabled: true,
      disableSignUp: env.signUp !== 'open',
      minPasswordLength: 10,
      maxPasswordLength: 128,
    },
    databaseHooks: {
      user: {
        create: {
          before: async () => {
            if (env.signUp === 'closed') {
              throw APIError.from('FORBIDDEN', {
                code: 'SIGN_UP_DISABLED',
                message: 'Sign up is disabled',
              })
            }
          },
        },
      },
    },
    session: { expiresIn: SESSION_LIFETIME_SECONDS },
    rateLimit: { enabled: true },
    advanced: {
      database: { generateId: 'uuid' },
      ipAddress: { ipAddressHeaders: ['x-real-ip'] },
    },
    plugins: [
      jwt({
        jwks: {
          keyPairConfig: { alg: 'EdDSA', crv: 'Ed25519' },
          rotationInterval: KEY_ROTATION_SECONDS,
          gracePeriod: KEY_GRACE_SECONDS,
        },
        jwt: {
          issuer: env.appUrl,
          audience: AUDIENCE,
          expirationTime: TOKEN_LIFETIME,
          definePayload: ({ user }) => tokenClaims(user, lookupFamily),
        },
      }),
    ],
  } satisfies BetterAuthOptions
}

export function createAuth(options: ReturnType<typeof authOptions>) {
  return betterAuth(options)
}

export type Auth = ReturnType<typeof createAuth>

export async function addUser(auth: Auth, email: string): Promise<string> {
  const password = randomBytes(18).toString('base64url')
  await auth.api.signUpEmail({ body: { email, password, name: '' } })
  return password
}
