import { authApi } from './auth-api.ts'

export const REFRESH_BEFORE_EXP_MS = 60_000

export type TokenClaims = {
  sub: string | null
  email: string | null
  familyId: string | null
  expiresAt: number | null
}

function stringClaim(claims: Record<string, unknown>, key: string) {
  const value = claims[key]
  return typeof value === 'string' && value !== '' ? value : null
}

export function readClaims(token: string): TokenClaims | null {
  const payload = token.split('.')[1]
  if (!payload) return null
  try {
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    const bytes = Uint8Array.from(json, (c) => c.charCodeAt(0))
    const claims: unknown = JSON.parse(new TextDecoder().decode(bytes))
    if (typeof claims !== 'object' || claims === null) return null
    const record = claims as Record<string, unknown>
    return {
      sub: stringClaim(record, 'sub'),
      email: stringClaim(record, 'email'),
      familyId: stringClaim(record, 'family_id'),
      expiresAt: typeof record.exp === 'number' ? record.exp * 1000 : null,
    }
  } catch {
    return null
  }
}

export type IssuedToken = { token: string; claims: TokenClaims }

export type TokenSource = {
  get: () => Promise<IssuedToken>
  invalidate: () => void
}

export function createTokenSource(
  fetchToken: () => Promise<string>,
  now: () => number = Date.now,
): TokenSource {
  let cached: IssuedToken | null = null
  let pending: Promise<IssuedToken> | null = null
  let generation = 0

  const fresh = (issued: IssuedToken | null): issued is IssuedToken =>
    issued !== null &&
    issued.claims.expiresAt !== null &&
    issued.claims.expiresAt - now() > REFRESH_BEFORE_EXP_MS

  return {
    get() {
      if (fresh(cached)) return Promise.resolve(cached)
      if (pending) return pending
      const started = generation
      const request = fetchToken()
        .then((token) => {
          const claims = readClaims(token)
          if (!claims) throw new Error('unreadable token')
          const issued = { token, claims }
          if (started === generation) cached = issued
          return issued
        })
        .finally(() => {
          if (pending === request) pending = null
        })
      pending = request
      return request
    },

    invalidate() {
      generation += 1
      cached = null
      pending = null
    },
  }
}

export const tokens: TokenSource = createTokenSource(authApi.token)
