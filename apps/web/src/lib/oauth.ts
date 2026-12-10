import { OAUTH_PROVIDERS } from './auth-api.ts'
import type { AuthAccount, AuthApi, OAuthProvider } from './auth-api.ts'

export type { OAuthProvider }

type Navigate = (url: string) => void

export async function startOAuth(
  api: Pick<AuthApi, 'signInSocial'>,
  provider: OAuthProvider,
  origin: string,
  navigate: Navigate,
) {
  const { url } = await api.signInSocial(provider, origin)
  navigate(url)
}

const PENDING_LINK_KEY = 'meridian.linking'

type LinkStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export async function startLink(
  api: Pick<AuthApi, 'linkSocial'>,
  provider: OAuthProvider,
  origin: string,
  storage: LinkStorage,
  navigate: Navigate,
) {
  storage.setItem(PENDING_LINK_KEY, provider)
  try {
    const { url } = await api.linkSocial(provider, origin)
    navigate(url)
  } catch (error) {
    storage.removeItem(PENDING_LINK_KEY)
    throw error
  }
}

export function takePendingLink(storage: LinkStorage): OAuthProvider | null {
  const value = storage.getItem(PENDING_LINK_KEY)
  storage.removeItem(PENDING_LINK_KEY)
  return OAUTH_PROVIDERS.find((provider) => provider === value) ?? null
}

const EMAIL_PROVIDER_ID = 'credential'

export type SignInMethod =
  | {
      kind: 'linked'
      provider: OAuthProvider | 'email'
      account: AuthAccount
      address: string | null
      unlink: 'allowed' | 'last-method' | 'never'
    }
  | { kind: 'available'; provider: OAuthProvider }

export function signInMethods(
  accounts: ReadonlyArray<AuthAccount>,
  enabled: ReadonlyArray<OAuthProvider>,
  email: string | null,
): Array<SignInMethod> {
  const several = accounts.length > 1
  return (['email', ...OAUTH_PROVIDERS] as const).flatMap(
    (provider): Array<SignInMethod> => {
      const providerId = provider === 'email' ? EMAIL_PROVIDER_ID : provider
      const linked = accounts.filter((a) => a.providerId === providerId)
      if (linked.length === 0) {
        return provider !== 'email' && enabled.includes(provider)
          ? [{ kind: 'available', provider }]
          : []
      }
      return linked.map((account) => ({
        kind: 'linked',
        provider,
        account,
        address: provider === 'email' ? email : null,
        unlink:
          provider === 'email' ? 'never' : several ? 'allowed' : 'last-method',
      }))
    },
  )
}

const REDIRECT_ERROR_PARAMS = ['error', 'error_description']

export function redirectErrorCode(href: string): string | null {
  return new URL(href).searchParams.get('error')
}

export function withoutRedirectError(href: string): string | null {
  const url = new URL(href)
  if (!REDIRECT_ERROR_PARAMS.some((key) => url.searchParams.has(key)))
    return null
  for (const key of REDIRECT_ERROR_PARAMS) url.searchParams.delete(key)
  return url.toString()
}
