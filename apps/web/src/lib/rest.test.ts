import { test } from 'node:test'
import assert from 'node:assert/strict'

import { AuthApiError } from './auth-api.ts'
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

type Sent = {
  url: string
  method: string
  accept: string | null
  contentType: string | null
  prefer: string | null
  body: unknown
}

function serving(...replies: Array<() => Response>) {
  const sent: Array<Sent> = []
  const pauses: Array<number> = []
  const fetchImpl = (input: RequestInfo | URL, init?: RequestInit) => {
    const headers = new Headers(init?.headers)
    sent.push({
      url: String(input),
      method: init?.method ?? 'GET',
      accept: headers.get('Accept'),
      contentType: headers.get('Content-Type'),
      prefer: headers.get('Prefer'),
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body,
    })
    const reply = replies[Math.min(sent.length, replies.length) - 1]
    return Promise.resolve().then(reply)
  }
  const rest = createRest(
    'https://app.example.com',
    rotating().source,
    fetchImpl,
    (ms) => {
      pauses.push(ms)
      return Promise.resolve()
    },
  )
  return { rest, sent, pauses }
}

const json = (status: number, body: unknown) => () =>
  new Response(JSON.stringify(body), { status })

const text = (status: number, body: string | null) => () =>
  new Response(body, { status })

const offline = () => {
  throw new TypeError('Failed to fetch')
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
  const { error } = await rest.select('meal', { select: 'id' })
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

test('читання — GET із закодованими фільтрами й без тіла', async () => {
  const { rest, sent } = serving(json(200, [{ code: 'A' }]))
  const { data } = await rest.select<{ code: string }>('family_invite', {
    select: 'code,expires_at',
    expires_at: 'gt.2026-01-01T00:00:00.000Z',
    code: 'eq.a+b &=%ї',
  })
  assert.deepEqual(data, [{ code: 'A' }])
  assert.deepEqual(sent, [
    {
      url:
        'https://app.example.com/rest/family_invite' +
        '?select=code%2Cexpires_at' +
        '&expires_at=gt.2026-01-01T00%3A00%3A00.000Z' +
        '&code=eq.a%2Bb+%26%3D%25%D1%97',
      method: 'GET',
      accept: null,
      contentType: null,
      prefer: null,
      body: undefined,
    },
  ])
})

test('читання одного рядка просить у PostgREST об’єкт, а не список', async () => {
  const { rest, sent } = serving(json(200, { code: 'A' }))
  const { data } = await rest.selectOne('family_invite', { code: 'eq.A' })
  assert.deepEqual(data, { code: 'A' })
  assert.equal(sent[0]?.accept, 'application/vnd.pgrst.object+json')
})

test('кожен запис — свій метод, адреса й Prefer, тіло — JSON', async () => {
  const row = { name: 'Омлет', deleted_at: null }
  const { rest, sent } = serving(text(201, ''))
  await rest.insert('pdf_import', row)
  await rest.upsert('meal', row)
  await rest.update('meal', 'a&b', row)
  await rest.rpc('create_family', row)
  await rest.rpc('starter_set')
  const base = 'https://app.example.com/rest/'
  const post = {
    method: 'POST',
    accept: null,
    contentType: 'application/json',
    prefer: null,
    body: row,
  }
  assert.deepEqual(sent, [
    { ...post, url: base + 'pdf_import' },
    { ...post, url: base + 'meal', prefer: 'resolution=merge-duplicates' },
    { ...post, url: base + 'meal?id=eq.a%26b', method: 'PATCH' },
    { ...post, url: base + 'rpc/create_family' },
    { ...post, url: base + 'rpc/starter_set', body: {} },
  ])
})

test('порожня відповідь 201 чи 204 — успіх', async () => {
  for (const reply of [text(201, ''), text(204, null)]) {
    const { rest } = serving(reply)
    assert.deepEqual(await rest.upsert('meal', {}), { data: null, error: null })
  }
})

test('відмова PostgREST доходить із кодом, повідомленням і деталями', async () => {
  const body = { code: '23505', message: 'дубль', details: 'ключ', hint: null }
  const { rest } = serving(json(409, body))
  assert.deepEqual(await rest.upsert('meal', {}), { data: null, error: body })
})

test('збій без придатного коду — помилка з порожнім кодом, а не успіх', async () => {
  const cases: Array<[() => Response, string]> = [
    [text(502, '<html>Bad Gateway</html>'), '<html>Bad Gateway</html>'],
    [text(502, ''), ''],
    [text(500, 'null'), 'null'],
    [text(400, '"23505"'), '"23505"'],
    [text(404, ''), ''],
    [json(400, { code: 23505, message: 'число' }), 'число'],
    [json(500, { code: '23505', message: 'збій' }), 'збій'],
    [offline, 'TypeError: Failed to fetch'],
  ]
  for (const [reply, message] of cases) {
    const { data, error } = await serving(reply).rest.upsert('meal', {})
    assert.equal(data, null)
    assert.equal(error?.code, '', message)
    assert.equal(error.message, message)
  }
})

test('200 з HTML замість JSON — помилка без коду', async () => {
  const { rest } = serving(text(200, '<!doctype html>'))
  const { data, error } = await rest.rpc('starter_set')
  assert.equal(data, null)
  assert.equal(error?.code, '')
})

test('збій токена не видає свого коду за код PostgREST', async () => {
  const source: TokenSource = {
    get: () => Promise.reject(new AuthApiError(500, '23505', 'HTTP 500')),
    invalidate: () => undefined,
  }
  const rest = createRest('https://app.example.com', source, offline)
  assert.deepEqual(await rest.upsert('meal', {}), {
    data: null,
    error: { code: '', message: 'AuthApiError: HTTP 500' },
  })
})

test('читання повторюється після мережевого збою, 503 і 520 з паузами 1, 2 і 4 с', async () => {
  const recovered = serving(
    offline,
    text(503, ''),
    text(520, ''),
    json(200, []),
  )
  assert.deepEqual(await recovered.rest.select('family', {}), {
    data: [],
    error: null,
  })
  assert.deepEqual(recovered.pauses, [1000, 2000, 4000])

  const lost = serving(offline)
  const { error } = await lost.rest.select('family', {})
  assert.equal(error?.message, 'TypeError: Failed to fetch')
  assert.equal(lost.sent.length, 4)
})

test('записи й RPC сам клієнт не повторює', async () => {
  for (const reply of [offline, text(503, '')]) {
    const { rest, sent } = serving(reply)
    await rest.insert('pdf_import', {})
    await rest.upsert('meal', {})
    await rest.update('meal', 'id', {})
    await rest.rpc('create_family_invite')
    assert.equal(sent.length, 4)
  }
})
