import { mock, test } from 'node:test'
import assert from 'node:assert/strict'

import { AuthApiError, createAuthApi } from './auth-api.ts'
import type { AuthAccount } from './auth-api.ts'
import {
  redirectErrorCode,
  signInMethods,
  startLink,
  startOAuth,
  takePendingLink,
  withoutRedirectError,
} from './oauth.ts'
import { authFailure } from './messages.ts'
import { uk } from './i18n/uk.ts'

const ORIGIN = 'https://app.example.com'

function memoryStorage() {
  const items = new Map<string, string>()
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function recording(response: () => Response | Promise<Response>) {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = []
  const fetchImpl = (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init })
    return Promise.resolve(response())
  }
  return { calls, api: createAuthApi(fetchImpl) }
}

test('кнопки лише для увімкнених провайдерів із трьох підтримуваних', async () => {
  const { api, calls } = recording(() => json(['github', 'apple', 'google']))
  assert.deepEqual(await api.providers(), ['google', 'github'])
  assert.equal(calls[0]?.url, '/auth/providers')
})

test('без маршруту провайдерів, з чужою відповіддю чи без мережі кнопок немає', async () => {
  assert.deepEqual(
    await recording(() => json({ message: 'Not Found' }, 404)).api.providers(),
    [],
  )
  assert.deepEqual(
    await recording(() => json({ github: true })).api.providers(),
    [],
  )
  assert.deepEqual(
    await recording(() =>
      Promise.reject(new TypeError('Failed to fetch')),
    ).api.providers(),
    [],
  )
})

test('вхід через провайдера просить адресу в Better Auth і веде туди сам', async () => {
  const { api, calls } = recording(() =>
    json({
      url: 'https://github.com/login/oauth/authorize?state=s',
      redirect: false,
    }),
  )
  const navigate = mock.fn()
  await startOAuth(api, 'github', ORIGIN, navigate)
  assert.equal(calls[0]?.url, '/auth/sign-in/social')
  assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), {
    provider: 'github',
    callbackURL: ORIGIN + '/',
    errorCallbackURL: ORIGIN + '/',
    disableRedirect: true,
  })
  assert.deepEqual(navigate.mock.calls[0]?.arguments, [
    'https://github.com/login/oauth/authorize?state=s',
  ])
})

test('прив’язка повертає на «Сім’ю» й лишає позначку для екрана повернення', async () => {
  const { api, calls } = recording(() =>
    json({ url: 'https://discord.com/oauth2/authorize', redirect: true }),
  )
  const storage = memoryStorage()
  const navigate = mock.fn()
  await startLink(api, 'discord', ORIGIN, storage, navigate)
  assert.equal(calls[0]?.url, '/auth/link-social')
  assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), {
    provider: 'discord',
    callbackURL: ORIGIN + '/family',
    errorCallbackURL: ORIGIN + '/family',
  })
  assert.equal(navigate.mock.callCount(), 1)
  assert.equal(takePendingLink(storage), 'discord')
})

test('сервер відмовив у прив’язці — позначки немає, переходу теж', async () => {
  const { api } = recording(() =>
    json({ code: 'SOCIAL_ACCOUNT_ALREADY_LINKED', message: 'linked' }, 400),
  )
  const storage = memoryStorage()
  const navigate = mock.fn()
  await assert.rejects(
    startLink(api, 'github', ORIGIN, storage, navigate),
    (error: unknown) =>
      error instanceof AuthApiError &&
      error.code === 'SOCIAL_ACCOUNT_ALREADY_LINKED',
  )
  assert.equal(navigate.mock.callCount(), 0)
  assert.equal(storage.items.size, 0)
})

test('чужа позначка в сховищі не вважається прив’язкою', () => {
  const pending = memoryStorage()
  pending.setItem('meridian.linking', 'apple')
  assert.equal(takePendingLink(pending), null)
  assert.equal(pending.items.size, 0)
})

test('помилка повернення: код Better Auth з ?error=, а з адреси вона зникає', () => {
  const href =
    ORIGIN + '/family?tab=1&error=account_not_linked&error_description=x'
  assert.equal(redirectErrorCode(href), 'account_not_linked')
  assert.equal(withoutRedirectError(href), ORIGIN + '/family?tab=1')
})

test('адреса без помилки повернення не переписується', () => {
  assert.equal(redirectErrorCode(ORIGIN + '/family'), null)
  assert.equal(withoutRedirectError(ORIGIN + '/family'), null)
  assert.equal(
    withoutRedirectError(ORIGIN + '/calendar?day=2026-11-17#top'),
    null,
  )
})

function account(providerId: string): AuthAccount {
  return { id: providerId + '-row', providerId, accountId: providerId + '-sub' }
}

test('способи входу: пошта з адресою, провайдер без адреси, увімкнений — кнопкою', () => {
  const methods = signInMethods(
    [account('github'), account('credential')],
    ['google', 'github'],
    'user@example.com',
  )
  assert.deepEqual(
    methods.map((m) =>
      m.kind === 'linked'
        ? [m.kind, m.provider, m.address, m.unlink]
        : [m.kind, m.provider],
    ),
    [
      ['linked', 'email', 'user@example.com', 'never'],
      ['available', 'google'],
      ['linked', 'github', null, 'allowed'],
    ],
  )
})

test('останній спосіб входу не відв’язується, а пошта не відв’язується ніколи', () => {
  assert.deepEqual(signInMethods([account('github')], ['github'], null), [
    {
      kind: 'linked',
      provider: 'github',
      account: account('github'),
      address: null,
      unlink: 'last-method',
    },
  ])
})

test('кожен код повернення OAuth від сервера входу має текст без технічних деталей', () => {
  for (const code of [
    'account_not_linked',
    'account_already_linked_to_different_user',
    'unable_to_link_account',
    'email_not_found',
    'email_not_verified',
    'SIGN_UP_DISABLED',
  ]) {
    const returned = redirectErrorCode(`${ORIGIN}/?error=${code}`)!
    assert.deepEqual(authFailure({ code: returned, message: returned }), {
      text: uk.errors.auth[code],
    })
  }
})
