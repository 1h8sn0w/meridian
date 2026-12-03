import { betterAuth } from 'better-auth'
import type { BetterAuthOptions } from 'better-auth'
import { jwt } from 'better-auth/plugins'
import pg from 'pg'

export const AUTH_SCHEMA = 'authn'
export const AUDIENCE = 'meridian'
export const TOKEN_LIFETIME = '15m'

const DAY_SECONDS = 24 * 60 * 60
export const KEY_ROTATION_SECONDS = 90 * DAY_SECONDS
export const KEY_GRACE_SECONDS = DAY_SECONDS

export interface AuthEnv {
  appUrl: string
  databaseUrl: string
  secret: string
}

export function readAuthEnv(env: NodeJS.ProcessEnv = process.env): AuthEnv {
  const missing = ['APP_URL', 'DATABASE_URL', 'BETTER_AUTH_SECRET'].filter(
    (name) => !env[name],
  )
  if (missing.length > 0) {
    throw new Error(`не задано змінні середовища: ${missing.join(', ')}`)
  }
  return {
    appUrl: env.APP_URL!,
    databaseUrl: env.DATABASE_URL!,
    secret: env.BETTER_AUTH_SECRET!,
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
  env: Pick<AuthEnv, 'appUrl' | 'secret'>,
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
      minPasswordLength: 10,
      maxPasswordLength: 128,
    },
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
