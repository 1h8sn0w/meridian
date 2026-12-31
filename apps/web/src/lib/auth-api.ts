import { getLocale } from './i18n/locale.ts'

const AUTH_BASE = '/auth'

export const OAUTH_PROVIDERS = ['google', 'discord', 'github'] as const

export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number]

export type AuthAccount = {
  id: string
  providerId: string
  accountId: string
}

export class AuthApiError extends Error {
  readonly status: number
  readonly code: string | undefined

  constructor(status: number, code: string | undefined, message: string) {
    super(message)
    this.name = 'AuthApiError'
    this.status = status
    this.code = code
  }
}

function codeOf(response: Response, body: unknown): string | undefined {
  const code: unknown = (body as { code?: unknown } | null)?.code
  if (typeof code === 'string' && code !== '') return code
  if (response.status !== 429) return undefined
  return Number(response.headers.get('X-Retry-After')) > 60
    ? 'TOO_MANY_LETTERS'
    : 'TOO_MANY_REQUESTS'
}

function messageOf(status: number, body: unknown): string {
  const message: unknown = (body as { message?: unknown } | null)?.message
  return typeof message === 'string' && message !== ''
    ? message
    : 'HTTP ' + status
}

export function createAuthApi(fetchImpl: typeof fetch = fetch) {
  async function call<T>(
    path: string,
    init: { method?: 'GET' | 'POST'; body?: unknown } = {},
  ): Promise<T> {
    const response = await fetchImpl(AUTH_BASE + path, {
      method: init.method ?? 'GET',
      credentials: 'same-origin',
      headers:
        init.body === undefined
          ? undefined
          : {
              'Content-Type': 'application/json',
              'Accept-Language': getLocale(),
            },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    })
    const text = await response.text()
    let body: unknown = null
    try {
      body = text === '' ? null : JSON.parse(text)
    } catch {
      body = null
    }
    if (!response.ok) {
      throw new AuthApiError(
        response.status,
        codeOf(response, body),
        messageOf(response.status, body),
      )
    }
    return body as T
  }

  return {
    signInEmail: (email: string, password: string) =>
      call<{ token: string | null }>('/sign-in/email', {
        method: 'POST',
        body: { email, password },
      }),

    signUpEmail: (email: string, password: string) =>
      call<{ token: string | null }>('/sign-up/email', {
        method: 'POST',
        body: { email, password, name: '' },
      }),

    resendConfirmation: (email: string) =>
      call<unknown>('/send-verification-email', {
        method: 'POST',
        body: { email },
      }),

    requestPasswordReset: (email: string) =>
      call<unknown>('/request-password-reset', {
        method: 'POST',
        body: { email },
      }),

    resetPassword: (token: string, newPassword: string) =>
      call<unknown>('/reset-password', {
        method: 'POST',
        body: { token, newPassword },
      }),

    changeEmail: (newEmail: string) =>
      call<unknown>('/change-email', { method: 'POST', body: { newEmail } }),

    signOut: () => call<unknown>('/sign-out', { method: 'POST', body: {} }),

    token: async () => (await call<{ token: string }>('/token')).token,

    providers: async (): Promise<Array<OAuthProvider>> => {
      try {
        const list = await call<unknown>('/providers')
        return Array.isArray(list)
          ? OAUTH_PROVIDERS.filter((provider) => list.includes(provider))
          : []
      } catch {
        return []
      }
    },

    mailEnabled: async (): Promise<boolean> => {
      try {
        const features = await call<{ mail?: unknown } | null>('/features')
        return features?.mail === true
      } catch {
        return false
      }
    },

    signInSocial: (provider: OAuthProvider, origin: string) =>
      call<{ url: string }>('/sign-in/social', {
        method: 'POST',
        body: {
          provider,
          callbackURL: origin + '/',
          errorCallbackURL: origin + '/',
          disableRedirect: true,
        },
      }),

    linkSocial: (provider: OAuthProvider, origin: string) =>
      call<{ url: string }>('/link-social', {
        method: 'POST',
        body: {
          provider,
          callbackURL: origin + '/family',
          errorCallbackURL: origin + '/family',
        },
      }),

    listAccounts: () => call<Array<AuthAccount>>('/list-accounts'),

    unlinkAccount: (account: AuthAccount) =>
      call<unknown>('/unlink-account', {
        method: 'POST',
        body: { accountId: account.id },
      }),
  }
}

export type AuthApi = ReturnType<typeof createAuthApi>

export const authApi = createAuthApi()
