import { randomBytes } from 'node:crypto'
import { betterAuth } from 'better-auth'
import type { BetterAuthOptions, BetterAuthPlugin } from 'better-auth'
import { APIError, createAuthEndpoint } from 'better-auth/api'
import { jwt } from 'better-auth/plugins'
import pg from 'pg'

const AUTH_SCHEMA = 'authn'
export const AUDIENCE = 'meridian'
const TOKEN_LIFETIME = '15m'

const DAY_SECONDS = 24 * 60 * 60
export const KEY_ROTATION_SECONDS = 90 * DAY_SECONDS
export const KEY_GRACE_SECONDS = DAY_SECONDS
export const SESSION_LIFETIME_SECONDS = 90 * DAY_SECONDS

export type SignUpMode = 'open' | 'oauth-only' | 'closed'

const OAUTH_PROVIDERS = ['google', 'discord', 'github'] as const

type OAuthProvider = (typeof OAUTH_PROVIDERS)[number]

export type SocialProviders = Partial<
  Record<OAuthProvider, { clientId: string; clientSecret: string }>
>

interface AuthEnv {
  appUrl: string
  databaseUrl: string
  secret: string
  signUp: SignUpMode
  socialProviders: SocialProviders
}

const FLAG_VALUES = ['', 'true', 'false']

function credentialVars(provider: OAuthProvider) {
  const prefix = provider.toUpperCase()
  return [`${prefix}_CLIENT_ID`, `${prefix}_CLIENT_SECRET`] as const
}

export function readAuthEnv(env: NodeJS.ProcessEnv = process.env): AuthEnv {
  const configured = OAUTH_PROVIDERS.filter((provider) =>
    credentialVars(provider).some((name) => env[name]),
  )
  const missing = [
    'APP_URL',
    'DATABASE_URL',
    'BETTER_AUTH_SECRET',
    ...configured.flatMap(credentialVars),
  ].filter((name) => !env[name])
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
    socialProviders: Object.fromEntries(
      configured.map((provider) => {
        const [clientId, clientSecret] = credentialVars(provider)
        return [
          provider,
          { clientId: env[clientId]!, clientSecret: env[clientSecret]! },
        ]
      }),
    ),
  }
}

export function createPool(databaseUrl: string): pg.Pool {
  return new pg.Pool({
    connectionString: databaseUrl,
    options: `-c search_path=${AUTH_SCHEMA}`,
  })
}

type FamilyLookup = (userId: string) => Promise<string | null>

export function familyLookup(pool: pg.Pool): FamilyLookup {
  return async (userId) => {
    const { rows } = await pool.query<{ family_id: string | null }>(
      'SELECT public.member_family_id($1) AS family_id',
      [userId],
    )
    return rows[0]?.family_id ?? null
  }
}

async function tokenClaims(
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

function providersRoute(socialProviders: SocialProviders) {
  const providers = OAUTH_PROVIDERS.filter(
    (provider) => provider in socialProviders,
  )
  return {
    id: 'providers',
    endpoints: {
      providers: createAuthEndpoint(
        '/providers',
        { method: 'GET' },
        async (ctx) => ctx.json(providers),
      ),
    },
  } satisfies BetterAuthPlugin
}

const NO_PROVIDER_TOKENS = {
  accessToken: null,
  refreshToken: null,
  idToken: null,
  accessTokenExpiresAt: null,
  refreshTokenExpiresAt: null,
}

async function dropProviderTokens() {
  return { data: NO_PROVIDER_TOKENS }
}

export function authOptions(
  env: Pick<AuthEnv, 'appUrl' | 'secret' | 'signUp' | 'socialProviders'>,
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
    onAPIError: { errorURL: `${env.appUrl}/` },
    socialProviders: env.socialProviders,
    account: {
      accountLinking: {
        enabled: true,
        disableImplicitLinking: true,
        allowDifferentEmails: true,
      },
    },
    user: {
      validateUserInfo: ({ user, source }) =>
        source.method === 'oauth' &&
        source.action === 'create-user' &&
        !user.emailVerified
          ? {
              error: 'email_not_verified',
              errorDescription: 'Provider email is not verified',
            }
          : undefined,
    },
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
      account: {
        create: { before: dropProviderTokens },
        update: { before: dropProviderTokens },
      },
    },
    session: { expiresIn: SESSION_LIFETIME_SECONDS },
    rateLimit: { enabled: true },
    advanced: {
      database: { generateId: 'uuid' },
      ipAddress: { ipAddressHeaders: ['x-real-ip'] },
    },
    plugins: [
      providersRoute(env.socialProviders),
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
