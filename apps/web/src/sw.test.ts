import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const ORIGIN = 'https://meridian.example'
const SOURCE = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8')

type FetchEvent = {
  request: { url: string; method: string; mode: string }
  respondWith: (response: Promise<Response>) => void
  waitUntil: (work: Promise<unknown>) => void
}

function worker(network: (url: string) => Response) {
  const listeners = new Map<string, (event: FetchEvent) => void>()
  const stored: Array<string> = []
  const cache = {
    put: (key: string | { url: string }) => {
      stored.push(typeof key === 'string' ? key : key.url)
      return Promise.resolve()
    },
  }
  runInNewContext(SOURCE, {
    self: {
      location: { origin: ORIGIN },
      addEventListener: (type: string, listener: (event: FetchEvent) => void) =>
        listeners.set(type, listener),
    },
    caches: {
      match: () => Promise.resolve(undefined),
      open: () => Promise.resolve(cache),
    },
    fetch: (request: { url: string }) => Promise.resolve(network(request.url)),
    URL,
    console,
  })

  return async (
    path: string,
    init: { method?: string; mode?: string } = {},
  ) => {
    const pending: Array<Promise<unknown>> = []
    let handled = false
    listeners.get('fetch')?.({
      request: {
        url: path.startsWith('http') ? path : ORIGIN + path,
        method: init.method ?? 'GET',
        mode: init.mode ?? 'no-cors',
      },
      respondWith: (response) => {
        handled = true
        pending.push(response)
      },
      waitUntil: (work) => void pending.push(work),
    })
    for (const work of pending) await work
    return { handled, stored: [...stored] }
  }
}

const html = () =>
  new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } })
const json = () =>
  new Response('{}', { headers: { 'content-type': 'application/json' } })
const script = () =>
  new Response('', { headers: { 'content-type': 'text/javascript' } })

test('API на тому самому походженні воркер не чіпає: /auth, /rest, /sync', async () => {
  const request = worker(json)
  for (const path of ['/auth/token', '/rest/meal', '/sync/stream']) {
    assert.equal((await request(path)).handled, false, path)
  }
})

test('чуже походження й не-GET ідуть повз воркер', async () => {
  const request = worker(json)
  assert.equal(
    (await request('https://cdn.example/assets/a.js')).handled,
    false,
  )
  assert.equal(
    (await request('/assets/a.js', { method: 'POST' })).handled,
    false,
  )
})

test('файли збірки, іконки й маніфест беруться з кешу й кладуться в нього', async () => {
  const request = worker(html)
  for (const path of [
    '/assets/index-abc.js',
    '/icons/icon-192.png',
    '/manifest.webmanifest',
  ]) {
    const result = await request(path)
    assert.equal(result.handled, true, path)
    assert.ok(result.stored.includes(ORIGIN + path), path)
  }
})

test('навігація будь-якої адреси кладе HTML під один ключ оболонки', async () => {
  const result = await worker(html)('/week', { mode: 'navigate' })
  assert.equal(result.handled, true)
  assert.deepEqual(result.stored, ['/'])
})

test('навігація, що повернула не HTML, у кеш оболонки не потрапляє', async () => {
  const result = await worker(json)('/rest/meal', { mode: 'navigate' })
  assert.equal(result.handled, true)
  assert.deepEqual(result.stored, [])
})

test('публічний конфіг іде з мережі й кладеться під свій ключ', async () => {
  const result = await worker(script)('/env.js')
  assert.equal(result.handled, true)
  assert.deepEqual(result.stored, ['/env.js'])
})

test('публічний конфіг, що повернувся не скриптом, у кеш не потрапляє', async () => {
  const result = await worker(html)('/env.js')
  assert.equal(result.handled, true)
  assert.deepEqual(result.stored, [])
})

test('activate стирає лише попередній кеш meridian-v2-shell-, чужий кеш origin лишає', async () => {
  const keys = [
    'meridian-v2-shell-v1',
    'meridian-v2-shell-v2',
    'other-app-shell',
  ]
  const deleted: Array<string> = []
  const listeners = new Map<
    string,
    (event: { waitUntil: (work: Promise<unknown>) => void }) => void
  >()
  runInNewContext(SOURCE, {
    self: {
      location: { origin: ORIGIN },
      addEventListener: (
        type: string,
        listener: (event: {
          waitUntil: (work: Promise<unknown>) => void
        }) => void,
      ) => listeners.set(type, listener),
      clients: { claim: () => Promise.resolve() },
    },
    caches: {
      keys: () => Promise.resolve(keys),
      delete: (key: string) => {
        deleted.push(key)
        return Promise.resolve(true)
      },
      match: () => Promise.resolve(undefined),
      open: () => Promise.resolve({ put: () => Promise.resolve() }),
    },
    URL,
    console,
  })
  const pending: Array<Promise<unknown>> = []
  listeners.get('activate')?.({
    waitUntil: (work) => {
      pending.push(work)
    },
  })
  await Promise.all(pending)
  assert.deepEqual(
    deleted,
    ['meridian-v2-shell-v1'],
    'чужий кеш того самого origin не наш: його стирала стара очистка кешів',
  )
})
