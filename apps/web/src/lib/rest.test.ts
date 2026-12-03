import { test } from 'node:test'
import assert from 'node:assert/strict'

import { createRest, withToken } from './rest.ts'
import type { TokenSource } from './token.ts'

function rotating() {
  let n = 0
  let invalidated = 0
  const source: TokenSource = {
    get: () => {
      n += 1
      return Promise.resolve({
        token: 'token-' + n,
        claims: { sub: 'user-1', email: null, familyId: null, expiresAt: null },
      })
    },
    invalidate: () => {
      invalidated += 1
    },
  }
  return { source, invalidated: () => invalidated }
}

function replying(statuses: Array<number>) {
  const seen: Array<{ url: string; authorization: string | null }> = []
  const fetchImpl = (input: RequestInfo | URL, init?: RequestInit) => {
    seen.push({
      url: String(input),
      authorization: new Headers(init?.headers).get('Authorization'),
    })
    return Promise.resolve(
      new Response('[]', {
        status: statuses[seen.length - 1] ?? 200,
        headers: { 'content-type': 'application/json' },
      }),
    )
  }
  return { fetchImpl, seen }
}

test('запит до PostgREST іде на /rest того самого походження з Bearer-токеном', async () => {
  const { source } = rotating()
  const { fetchImpl, seen } = replying([200])
  const rest = createRest('https://app.example.com', source, fetchImpl)
  const { error } = await rest.from('meal').select('id')
  assert.equal(error, null)
  assert.equal(seen[0]?.url, 'https://app.example.com/rest/meal?select=id')
  assert.equal(seen[0]?.authorization, 'Bearer token-1')
})

test('401 від PostgREST — забути токен і повторити один раз зі свіжим', async () => {
  const { source, invalidated } = rotating()
  const { fetchImpl, seen } = replying([401, 200])
  const response = await withToken(source, fetchImpl)('https://x/rest/meal')
  assert.equal(response.status, 200)
  assert.equal(invalidated(), 1)
  assert.deepEqual(
    seen.map((s) => s.authorization),
    ['Bearer token-1', 'Bearer token-2'],
  )
})

test('другий 401 поспіль повертається як є, без нескінченних повторів', async () => {
  const { source } = rotating()
  const { fetchImpl, seen } = replying([401, 401, 200])
  const response = await withToken(source, fetchImpl)('https://x/rest/meal')
  assert.equal(response.status, 401)
  assert.equal(seen.length, 2)
})
