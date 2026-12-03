import { PostgrestClient } from '@supabase/postgrest-js'
import { tokens } from './token.ts'
import type { TokenSource } from './token.ts'

const REST_BASE = '/rest'

export type Rest = PostgrestClient

export function withToken(
  source: TokenSource,
  fetchImpl: typeof fetch = fetch,
): typeof fetch {
  const send = async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers = new Headers(init?.headers)
    headers.set('Authorization', 'Bearer ' + (await source.get()).token)
    return fetchImpl(input, { ...init, headers })
  }
  return async (input, init) => {
    const response = await send(input, init)
    if (response.status !== 401) return response
    source.invalidate()
    return send(input, init)
  }
}

export function createRest(
  origin: string,
  source: TokenSource,
  fetchImpl: typeof fetch = fetch,
): Rest {
  return new PostgrestClient(origin + REST_BASE, {
    fetch: withToken(source, fetchImpl),
  })
}

let client: Rest | null = null

export function getRest(): Rest {
  client ??= createRest(window.location.origin, tokens)
  return client
}
