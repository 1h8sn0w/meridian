import assert from 'node:assert/strict'
import { afterEach, beforeEach, mock, test } from 'node:test'
import { readAuthEnv } from './auth.ts'
import type { Auth, SignUpMode } from './auth.ts'
import { createMailer } from './mailer.ts'
import {
  APP_URL,
  cookiesOf,
  CREDENTIALS,
  errorCode,
  passTime,
  post,
  request,
  setup,
} from './test-setup.ts'
import type { StoredAccount } from './test-setup.ts'

const PROVIDERS = {
  google: { clientId: 'google-id', clientSecret: 'google-secret' },
  discord: { clientId: 'discord-id', clientSecret: 'discord-secret' },
  github: { clientId: 'github-id', clientSecret: 'github-secret' },
}

type Provider = keyof typeof PROVIDERS

const PROVIDER_IDS = Object.keys(PROVIDERS) as Provider[]

interface ProviderUser {
  id: string
  email: string | null
  verified: boolean
}

const providerUser: Record<Provider, ProviderUser> = {
  google: { id: '', email: null, verified: false },
  discord: { id: '', email: null, verified: false },
  github: { id: '', email: null, verified: false },
}

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    headers: { 'content-type': 'application/json' },
  })
}

function idToken({ id, email, verified }: ProviderUser): string {
  const encode = (part: object) =>
    Buffer.from(JSON.stringify(part)).toString('base64url')
  const claims = { sub: id, email, email_verified: verified, name: 'user1' }
  return `${encode({ alg: 'RS256' })}.${encode(claims)}.signature`
}

function fakeProvider(url: string): Response | null {
  const { google, discord, github } = providerUser
  switch (url) {
    case 'https://oauth2.googleapis.com/token':
    case 'https://discord.com/api/oauth2/token':
    case 'https://github.com/login/oauth/access_token':
      return json({
        access_token: 'access',
        refresh_token: 'refresh',
        id_token: idToken(google),
        expires_in: 3600,
        refresh_token_expires_in: 7200,
        token_type: 'Bearer',
      })
    case 'https://discord.com/api/users/@me':
      return json({
        id: discord.id,
        username: 'user1',
        global_name: 'Користувач 1',
        avatar: null,
        discriminator: '0',
        email: discord.email,
        verified: discord.verified,
      })
    case 'https://api.github.com/user':
      return json({ id: Number(github.id), login: 'user1', email: null })
    case 'https://api.github.com/user/emails':
      return json(
        github.email
          ? [{ email: github.email, primary: true, verified: github.verified }]
          : [],
      )
    default:
      return null
  }
}

const realFetch = globalThis.fetch

beforeEach(() => {
  providerUser.google = { id: '300', email: 'user@example.com', verified: true }
  providerUser.discord = {
    id: '100',
    email: 'user@example.com',
    verified: true,
  }
  providerUser.github = { id: '200', email: 'user@example.com', verified: true }
  globalThis.fetch = async (input, init) => {
    const url = input instanceof Request ? input.url : String(input)
    return fakeProvider(decodeURIComponent(url)) ?? realFetch(input, init)
  }
})

afterEach(() => {
  globalThis.fetch = realFetch
})

async function finishAtProvider(
  auth: Auth,
  provider: Provider,
  started: Response,
  cookie: string,
): Promise<{ location: string; cookie: string }> {
  const { url } = (await started.json()) as { url: string }
  const state = new URL(url).searchParams.get('state')!
  const callback = await request(
    auth,
    `/callback/${provider}?code=code&state=${state}`,
    { cookie: cookiesOf(started, cookie) },
  )
  assert.equal(callback.status, 302)
  return {
    location: callback.headers.get('location')!,
    cookie: cookiesOf(callback, cookiesOf(started, cookie)),
  }
}

async function signInWith(auth: Auth, provider: Provider) {
  const started = await post(auth, '/sign-in/social', {
    provider,
    callbackURL: `${APP_URL}/`,
    errorCallbackURL: `${APP_URL}/`,
    disableRedirect: true,
  })
  return finishAtProvider(auth, provider, started, '')
}

async function linkWith(auth: Auth, provider: Provider, cookie: string) {
  const started = await request(auth, '/link-social', {
    cookie,
    body: {
      provider,
      callbackURL: `${APP_URL}/family`,
      errorCallbackURL: `${APP_URL}/family`,
    },
  })
  return finishAtProvider(auth, provider, started, cookie)
}

async function signUpEmail(auth: Auth): Promise<string> {
  const response = await post(auth, '/sign-up/email', {
    ...CREDENTIALS,
    name: '',
  })
  assert.equal(response.status, 200)
  return cookiesOf(response)
}

async function sessionUserId(auth: Auth, cookie: string) {
  const response = await request(auth, '/get-session', { cookie })
  const body = (await response.json()) as { user: { id: string } } | null
  return body?.user.id ?? null
}

async function accountsOf(auth: Auth, cookie: string) {
  const response = await request(auth, '/list-accounts', { cookie })
  return (await response.json()) as Array<{
    id: string
    providerId: string
    accountId: string
  }>
}

function oauthSetup(mode: SignUpMode = 'open') {
  return setup({ mode, socialProviders: PROVIDERS })
}

const TOKENS = {
  accessToken: 'old-access',
  refreshToken: 'old-refresh',
  idToken: 'old-id',
  accessTokenExpiresAt: new Date(0),
  refreshTokenExpiresAt: new Date(0),
}

function assertNoTokens(account: StoredAccount) {
  for (const column of Object.keys(TOKENS) as Array<keyof typeof TOKENS>) {
    assert.equal(account[column], null, column)
  }
}

test('GET /auth/providers повертає лише провайдери, для яких задано і client id, і secret', async () => {
  const env = readAuthEnv({
    APP_URL,
    DATABASE_URL: 'postgresql://meridian_auth@db/postgres',
    BETTER_AUTH_SECRET: 's',
    GOOGLE_CLIENT_ID: 'google-id',
    GOOGLE_CLIENT_SECRET: 'google-secret',
    DISCORD_CLIENT_ID: 'discord-id',
    DISCORD_CLIENT_SECRET: 'discord-secret',
    GITHUB_CLIENT_ID: '',
    GITHUB_CLIENT_SECRET: '',
  })
  assert.deepEqual(env.socialProviders, {
    google: { clientId: 'google-id', clientSecret: 'google-secret' },
    discord: { clientId: 'discord-id', clientSecret: 'discord-secret' },
  })
  const { auth } = setup({ socialProviders: env.socialProviders })
  const response = await request(auth, '/providers')
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), ['google', 'discord'])

  const none = await request(setup().auth, '/providers')
  assert.deepEqual(await none.json(), [])
})

test('readAuthEnv: провайдер лише з однією змінною з пари зупиняє старт і називає відсутню', () => {
  assert.throws(
    () =>
      readAuthEnv({
        APP_URL,
        DATABASE_URL: 'postgresql://meridian_auth@db/postgres',
        BETTER_AUTH_SECRET: 's',
        GITHUB_CLIENT_ID: 'github-id',
        DISCORD_CLIENT_SECRET: 'discord-secret',
      }),
    /не задано змінні середовища: DISCORD_CLIENT_ID, GITHUB_CLIENT_SECRET$/,
  )
})

test('callback провайдера — APP_URL/auth/callback/<провайдер>', async () => {
  const { auth } = oauthSetup()
  const response = await post(auth, '/sign-in/social', {
    provider: 'github',
    callbackURL: `${APP_URL}/`,
    disableRedirect: true,
  })
  const { url } = (await response.json()) as { url: string }
  assert.equal(
    new URL(url).searchParams.get('redirect_uri'),
    `${APP_URL}/auth/callback/github`,
  )
})

test('новий користувач через Discord отримує акаунт із поштою Discord і одразу входить у застосунок', async () => {
  const { auth, db } = oauthSetup('oauth-only')
  providerUser.discord.email = 'new@example.com'
  const { location, cookie } = await signInWith(auth, 'discord')

  assert.equal(location, `${APP_URL}/`)
  assert.equal(db.user.length, 1)
  assert.equal(db.user[0]!.email, 'new@example.com')
  assert.equal(db.user[0]!.emailVerified, true)
  assert.equal(await sessionUserId(auth, cookie), db.user[0]!.id)
  const accounts = await accountsOf(auth, cookie)
  assert.deepEqual(
    accounts.map(({ providerId, accountId }) => ({ providerId, accountId })),
    [{ providerId: 'discord', accountId: '100' }],
  )
})

test('Discord без пошти — відмова email_not_found, користувача не створено', async () => {
  const { auth, db } = oauthSetup()
  providerUser.discord.email = null
  const { location } = await signInWith(auth, 'discord')
  assert.equal(location, `${APP_URL}/?error=email_not_found`)
  assert.equal(db.user.length, 0)
})

test('Discord з непідтвердженою поштою — відмова email_not_verified, користувача не створено', async () => {
  const { auth, db } = oauthSetup()
  providerUser.discord.verified = false
  const { location } = await signInWith(auth, 'discord')
  assert.equal(
    new URL(location).searchParams.get('error'),
    'email_not_verified',
  )
  assert.equal(db.user.length, 0)
  assert.equal(db.account.length, 0)
})

test('DISABLE_SIGNUP: новий користувач через провайдера отримує SIGN_UP_DISABLED', async () => {
  const { auth, db } = oauthSetup('closed')
  const { location } = await signInWith(auth, 'github')
  assert.equal(new URL(location).searchParams.get('error'), 'SIGN_UP_DISABLED')
  assert.equal(db.user.length, 0)
})

for (const provider of PROVIDER_IDS) {
  test(`${provider}: вхід із поштою неприв’язаного акаунта — account_not_linked, без сесії, другого акаунта й тихої прив’язки, а після прив’язки відкриває той самий акаунт`, async () => {
    const { auth, db } = oauthSetup()
    const ownerCookie = await signUpEmail(auth)
    const userId = await sessionUserId(auth, ownerCookie)
    db.user[0]!.emailVerified = true

    const refused = await signInWith(auth, provider)
    assert.equal(refused.location, `${APP_URL}/?error=account_not_linked`)
    assert.doesNotMatch(refused.cookie, /session_token=/)
    assert.equal(db.session.length, 1)
    assert.equal(db.user.length, 1)
    assert.deepEqual(
      db.account.map((account) => account.providerId),
      ['credential'],
    )

    await linkWith(auth, provider, ownerCookie)
    const opened = await signInWith(auth, provider)
    assert.equal(opened.location, `${APP_URL}/`)
    assert.match(opened.cookie, /session_token=/)
    assert.equal(await sessionUserId(auth, opened.cookie), userId)
  })
}

for (const provider of PROVIDER_IDS) {
  test(`${provider}: пошта, підтверджена листом, не прив’язує провайдера сама — account_not_linked`, async () => {
    const links: string[] = []
    const mailer = createMailer('no-reply@meridian.example', async (letter) =>
      links.push(letter.text.match(/https:\S+/)![0]),
    )
    const { auth, db } = setup({ socialProviders: PROVIDERS, mailer })
    await post(auth, '/sign-up/email', { ...CREDENTIALS, name: '' })
    const confirmed = await request(
      auth,
      links[0]!.slice(`${APP_URL}/auth`.length),
    )
    assert.equal(db.user[0]!.emailVerified, true)

    const refused = await signInWith(auth, provider)
    assert.equal(refused.location, `${APP_URL}/?error=account_not_linked`)
    assert.equal(db.account.length, 1)

    await linkWith(auth, provider, cookiesOf(confirmed))
    const opened = await signInWith(auth, provider)
    assert.equal(await sessionUserId(auth, opened.cookie), db.user[0]!.id)
  })

  test(`${provider}: прив’язаний до акаунта без підтвердженої пошти впускає без листа, а збіг пошти її підтверджує`, async () => {
    const letters: string[] = []
    const mailer = createMailer('no-reply@meridian.example', async (letter) =>
      letters.push(letter.subject),
    )
    const { auth, db, withMode } = setup({ socialProviders: PROVIDERS })
    await linkWith(auth, provider, await signUpEmail(auth))
    assert.equal(db.user[0]!.emailVerified, false)

    const withMail = withMode('open', mailer)
    const opened = await signInWith(withMail, provider)
    assert.equal(opened.location, `${APP_URL}/`)
    assert.equal(await sessionUserId(withMail, opened.cookie), db.user[0]!.id)
    assert.equal(db.user[0]!.emailVerified, true)
    assert.equal(letters.length, 0)
  })
}

test('з увімкненою поштою провайдер із непідтвердженою поштою все одно не заводить акаунт', async () => {
  const mailer = createMailer('no-reply@meridian.example', async () => {
    assert.fail('листа не має бути')
  })
  const { auth, db } = setup({ socialProviders: PROVIDERS, mailer })
  providerUser.discord.verified = false
  const { location } = await signInWith(auth, 'discord')
  assert.equal(
    new URL(location).searchParams.get('error'),
    'email_not_verified',
  )
  assert.equal(db.user.length, 0)
})

test('та сама підтверджена пошта через другого провайдера — account_not_linked: акаунт із Discord не прив’язує GitHub сам', async () => {
  const { auth, db } = oauthSetup()
  await signInWith(auth, 'discord')
  const { location } = await signInWith(auth, 'github')
  assert.equal(location, `${APP_URL}/?error=account_not_linked`)
  assert.deepEqual(
    db.account.map((account) => account.providerId),
    ['discord'],
  )
})

test('прив’язка GitHub з іншою поштою до email-акаунта: list-accounts показує github, і вхід через GitHub відкриває той самий акаунт', async () => {
  const { auth } = oauthSetup()
  const cookie = await signUpEmail(auth)
  const userId = await sessionUserId(auth, cookie)
  providerUser.github.email = 'other@example.com'

  const linked = await linkWith(auth, 'github', cookie)
  assert.equal(linked.location, `${APP_URL}/family`)
  assert.deepEqual(
    (await accountsOf(auth, cookie)).map((account) => account.providerId),
    ['credential', 'github'],
  )

  const { location, cookie: githubCookie } = await signInWith(auth, 'github')
  assert.equal(location, `${APP_URL}/`)
  assert.equal(await sessionUserId(auth, githubCookie), userId)
})

test('акаунт провайдера, прив’язаний до іншого користувача, не переприв’язується', async () => {
  const { auth } = oauthSetup()
  providerUser.github.email = 'other@example.com'
  await signInWith(auth, 'github')
  const cookie = await signUpEmail(auth)
  const { location } = await linkWith(auth, 'github', cookie)
  assert.equal(
    location,
    `${APP_URL}/family?error=account_already_linked_to_different_user`,
  )
})

test('відв’язка працює, а останній спосіб входу відв’язати не можна', async () => {
  const { auth } = oauthSetup()
  const cookie = await signUpEmail(auth)
  await linkWith(auth, 'github', cookie)
  const github = (await accountsOf(auth, cookie)).find(
    (account) => account.providerId === 'github',
  )!

  const unlinked = await request(auth, '/unlink-account', {
    cookie,
    body: { accountId: github.id },
  })
  assert.equal(unlinked.status, 200)
  const [credential] = await accountsOf(auth, cookie)
  assert.equal(credential!.providerId, 'credential')

  const last = await request(auth, '/unlink-account', {
    cookie,
    body: { accountId: credential!.id },
  })
  assert.equal(last.status, 400)
  assert.equal(await errorCode(last), 'FAILED_TO_UNLINK_LAST_ACCOUNT')
})

test('через добу після входу відв’язка — SESSION_NOT_FRESH, а новий вхід знову відв’язує', async (t) => {
  const { auth } = oauthSetup()
  const cookie = await signUpEmail(auth)
  await linkWith(auth, 'discord', cookie)
  await linkWith(auth, 'github', cookie)
  const unlink = async (provider: Provider, session: string) => {
    const account = (await accountsOf(auth, session)).find(
      ({ providerId }) => providerId === provider,
    )!
    return request(auth, '/unlink-account', {
      cookie: session,
      body: { accountId: account.id },
    })
  }

  passTime(t, 24 * 60 * 60 - 60)
  assert.equal((await unlink('discord', cookie)).status, 200)

  mock.timers.tick(2 * 60 * 1000)
  const refused = await unlink('github', cookie)
  assert.equal(refused.status, 403)
  assert.equal(await errorCode(refused), 'SESSION_NOT_FRESH')

  const fresh = await signInWith(auth, 'github')
  assert.equal((await unlink('github', fresh.cookie)).status, 200)
  assert.deepEqual(
    (await accountsOf(auth, fresh.cookie)).map(({ providerId }) => providerId),
    ['credential'],
  )
})

for (const provider of PROVIDER_IDS) {
  test(`${provider}: перший вхід не зберігає токенів, а повторний стирає збережені раніше`, async () => {
    const { auth, db } = oauthSetup()
    const first = await signInWith(auth, provider)
    assert.equal(db.account.length, 1)
    assertNoTokens(db.account[0]!)

    Object.assign(db.account[0]!, TOKENS)
    const second = await signInWith(auth, provider)
    assertNoTokens(db.account[0]!)
    assert.equal(db.account.length, 1)
    assert.equal(
      await sessionUserId(auth, second.cookie),
      await sessionUserId(auth, first.cookie),
    )
  })

  test(`${provider}: прив’язка й повторна прив’язка не зберігають токенів, пароль лишається`, async () => {
    const { auth, db } = oauthSetup()
    const cookie = await signUpEmail(auth)
    const password = db.account[0]!.password
    assert.ok(password)

    await linkWith(auth, provider, cookie)
    assert.deepEqual(
      db.account.map((account) => account.providerId),
      ['credential', provider],
    )
    assertNoTokens(db.account[1]!)

    Object.assign(db.account[1]!, TOKENS)
    await linkWith(auth, provider, cookie)
    assert.equal(db.account.length, 2)
    assertNoTokens(db.account[1]!)
    assert.equal(db.account[0]!.password, password)
  })
}

test('зміна пароля працює: вхід — з новим паролем, а не зі старим', async () => {
  const { auth } = oauthSetup()
  const cookie = await signUpEmail(auth)
  const changed = await request(auth, '/change-password', {
    cookie,
    body: {
      currentPassword: CREDENTIALS.password,
      newPassword: 'password-456',
    },
  })
  assert.equal(changed.status, 200)
  const signIn = (password: string) =>
    post(auth, '/sign-in/email', { email: CREDENTIALS.email, password })
  assert.equal((await signIn(CREDENTIALS.password)).status, 401)
  assert.equal((await signIn('password-456')).status, 200)
})

test('повернення без state веде в застосунок з ?error=, а не на сторінку помилки Better Auth', async () => {
  const { auth } = oauthSetup()
  const response = await request(auth, '/callback/github?code=code')
  assert.equal(response.status, 302)
  assert.equal(
    response.headers.get('location'),
    `${APP_URL}/?error=state_not_found`,
  )
})
