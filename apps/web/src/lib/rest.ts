import { tokens } from './token.ts'
import type { TokenSource } from './token.ts'

const REST_BASE = '/rest'

const READ_RETRY_DELAYS_MS = [1000, 2000, 4000]

const RETRIED_READ_STATUSES = [503, 520]

export type RestError = { code: string; message: string }

export type RestResult<T> =
  { data: T; error: null } | { data: null; error: RestError }

type Query = Record<string, string>
type Row = Record<string, unknown>

export type Rest = {
  select: <T>(table: string, query: Query) => Promise<RestResult<Array<T>>>
  selectOne: <T>(table: string, query: Query) => Promise<RestResult<T>>
  insert: (table: string, row: Row) => Promise<RestResult<null>>
  upsert: (table: string, row: Row) => Promise<RestResult<null>>
  update: (table: string, id: string, row: Row) => Promise<RestResult<null>>
  rpc: (fn: string, args?: Row) => Promise<RestResult<unknown>>
}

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

function errorFields(body: string): Partial<RestError> | null {
  try {
    return JSON.parse(body) as Partial<RestError> | null
  } catch {
    return null
  }
}

function refusal(status: number, body: string): RestError {
  const fields = errorFields(body)
  return {
    ...fields,
    message: typeof fields?.message === 'string' ? fields.message : body,
    code: status < 500 && typeof fields?.code === 'string' ? fields.code : '',
  }
}

async function settle<T>(
  request: () => Promise<Response>,
): Promise<RestResult<T>> {
  try {
    const response = await request()
    const body = await response.text()
    if (!response.ok)
      return { data: null, error: refusal(response.status, body) }
    return { data: (body === '' ? null : JSON.parse(body)) as T, error: null }
  } catch (cause) {
    return { data: null, error: { code: '', message: String(cause) } }
  }
}

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms))

export function createRest(
  origin: string,
  source: TokenSource,
  fetchImpl: typeof fetch = fetch,
  pause: (ms: number) => Promise<void> = wait,
): Rest {
  const base = origin + REST_BASE + '/'
  const send = withToken(source, fetchImpl)

  const read = <T>(table: string, query: Query, headers?: HeadersInit) =>
    settle<T>(async () => {
      const url = base + table + '?' + new URLSearchParams(query)
      for (const delay of READ_RETRY_DELAYS_MS) {
        const response = await send(url, { headers }).catch(() => null)
        if (response && !RETRIED_READ_STATUSES.includes(response.status))
          return response
        await pause(delay)
      }
      return send(url, { headers })
    })

  const write = <T>(
    method: 'POST' | 'PATCH',
    path: string,
    body: Row,
    headers?: Record<string, string>,
  ) =>
    settle<T>(() =>
      send(base + path, {
        method,
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
      }),
    )

  return {
    select: read,
    selectOne: (table, query) =>
      read(table, query, { Accept: 'application/vnd.pgrst.object+json' }),
    insert: (table, row) => write('POST', table, row),
    upsert: (table, row) =>
      write('POST', table, row, { Prefer: 'resolution=merge-duplicates' }),
    update: (table, id, row) =>
      write(
        'PATCH',
        table + '?' + new URLSearchParams({ id: 'eq.' + id }),
        row,
      ),
    rpc: (fn, args = {}) => write('POST', 'rpc/' + fn, args),
  }
}

let client: Rest | null = null

export function getRest(): Rest {
  client ??= createRest(window.location.origin, tokens)
  return client
}
