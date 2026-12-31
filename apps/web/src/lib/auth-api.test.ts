import { test } from 'node:test'
import assert from 'node:assert/strict'

import { AuthApiError, createAuthApi } from './auth-api.ts'

function replying(response: Response) {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = []
  const api = createAuthApi((input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init })
    return Promise.resolve(response)
  })
  return { api, calls }
}

test('вхід шле пошту й пароль JSON-ом на /auth з cookie того самого походження', async () => {
  const { api, calls } = replying(new Response('{"redirect":false}'))
  await api.signInEmail('user@example.com', 'password-123')
  assert.equal(calls[0]?.url, '/auth/sign-in/email')
  assert.equal(calls[0]?.init?.method, 'POST')
  assert.equal(calls[0]?.init?.credentials, 'same-origin')
  assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), {
    email: 'user@example.com',
    password: 'password-123',
  })
})

test('реєстрація шле порожнє ім’я: Better Auth його вимагає, а застосунок не питає', async () => {
  const { api, calls } = replying(new Response('{}'))
  await api.signUpEmail('user@example.com', 'password-123')
  assert.equal(calls[0]?.url, '/auth/sign-up/email')
  assert.equal(JSON.parse(String(calls[0]?.init?.body)).name, '')
})

test('токен — рядок із відповіді /auth/token', async () => {
  const { api, calls } = replying(new Response('{"token":"a.b.c"}'))
  assert.equal(await api.token(), 'a.b.c')
  assert.equal(calls[0]?.init?.method, 'GET')
})

test('відмова сервера несе статус і код Better Auth для перекладу', async () => {
  const { api } = replying(
    new Response(
      '{"code":"INVALID_EMAIL_OR_PASSWORD","message":"Invalid email or password"}',
      { status: 401 },
    ),
  )
  await assert.rejects(
    api.signInEmail('user@example.com', 'wrong-password'),
    (error: unknown) =>
      error instanceof AuthApiError &&
      error.status === 401 &&
      error.code === 'INVALID_EMAIL_OR_PASSWORD',
  )
})

test('ліміт запитів без коду в тілі отримує власний код', async () => {
  const { api } = replying(
    new Response('{"message":"Too many requests. Please try again later."}', {
      status: 429,
    }),
  )
  await assert.rejects(
    api.signInEmail('user@example.com', 'password-123'),
    (error: unknown) =>
      error instanceof AuthApiError && error.code === 'TOO_MANY_REQUESTS',
  )
})

test('годинний ліміт листів має власний код: «через хвилину» було б неправдою', async () => {
  const { api } = replying(
    new Response('{"message":"Too many requests."}', {
      status: 429,
      headers: { 'X-Retry-After': '3400' },
    }),
  )
  await assert.rejects(
    api.requestPasswordReset('user@example.com'),
    (error: unknown) =>
      error instanceof AuthApiError && error.code === 'TOO_MANY_LETTERS',
  )
})

test('запити несуть мову інтерфейсу: нею приходять листи', async () => {
  const { api, calls } = replying(new Response('{"status":true}'))
  await api.requestPasswordReset('user@example.com')
  assert.equal(calls[0]?.url, '/auth/request-password-reset')
  assert.equal(
    new Headers(calls[0]?.init?.headers).get('Accept-Language'),
    'uk',
  )
})

test('листові функції є лише тоді, коли сервер сказав mail: true', async () => {
  const mail = (response: Response) => replying(response).api.mailEnabled()
  assert.equal(await mail(new Response('{"mail":true}')), true)
  assert.equal(await mail(new Response('{"mail":false}')), false)
  assert.equal(await mail(new Response('null')), false)
  assert.equal(await mail(new Response('{}', { status: 404 })), false)
})

test('відповідь не JSON — помилка зі статусом, а не збій розбору', async () => {
  const { api } = replying(new Response('Bad Gateway', { status: 502 }))
  await assert.rejects(
    api.token(),
    (error: unknown) =>
      error instanceof AuthApiError &&
      error.status === 502 &&
      error.code === undefined &&
      error.message === 'HTTP 502',
  )
})
