import { AuthApiError } from './auth-api.ts'
import type { TokenClaims, TokenSource } from './token.ts'

export const IDENTITY_KEY = 'meridian.identity'

export type Identity = {
  userId: string
  email: string | null
  familyId: string | null
}

type IdentityStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

function identityFromClaims(claims: TokenClaims): Identity | null {
  return claims.sub
    ? { userId: claims.sub, email: claims.email, familyId: claims.familyId }
    : null
}

function optionalString(value: unknown): string | null | undefined {
  if (value === null) return null
  return typeof value === 'string' && value !== '' ? value : undefined
}

export function readIdentity(storage: IdentityStorage): Identity | null {
  try {
    const raw: unknown = JSON.parse(storage.getItem(IDENTITY_KEY) ?? 'null')
    if (typeof raw !== 'object' || raw === null) return null
    const record = raw as Record<string, unknown>
    const userId = optionalString(record.userId)
    const email = optionalString(record.email)
    const familyId = optionalString(record.familyId)
    if (!userId || email === undefined || familyId === undefined) return null
    return { userId, email, familyId }
  } catch {
    return null
  }
}

function saveIdentity(storage: IdentityStorage, identity: Identity) {
  storage.setItem(IDENTITY_KEY, JSON.stringify(identity))
}

export function forgetIdentity(storage: IdentityStorage) {
  storage.removeItem(IDENTITY_KEY)
}

export async function restoreIdentity(
  source: Pick<TokenSource, 'get'>,
  storage: IdentityStorage,
): Promise<Identity | null> {
  try {
    return rememberIdentity(storage, (await source.get()).claims)
  } catch (error) {
    if (error instanceof AuthApiError && error.status === 401) {
      forgetIdentity(storage)
      return null
    }
    return readIdentity(storage)
  }
}

export function rememberIdentity(
  storage: IdentityStorage,
  claims: TokenClaims,
): Identity | null {
  const identity = identityFromClaims(claims)
  if (identity) saveIdentity(storage, identity)
  else forgetIdentity(storage)
  return identity
}
