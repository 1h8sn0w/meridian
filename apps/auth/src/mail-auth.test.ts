import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import type { TestContext } from 'node:test'
import { readAuthEnv } from './auth.ts'
import type { Auth } from './auth.ts'
import {
  CONFIRM_LINK_SECONDS,
  EVEN_ANSWER_MS,
  MAIL_REQUESTS_PER_HOUR,
  RESET_LINK_SECONDS,
} from './mail-auth.ts'
import { createMailer } from './mailer.ts'
import type { Deliver, OutgoingLetter } from './mailer.ts'
import {
  APP_URL,
  clientIp,
  cookiesOf,
  CREDENTIALS,
  errorCode,
  post,
  request,
  setup,
} from './test-setup.ts'

const FROM = 'no-reply@meridian.example'
const NEW_PASSWORD = 'password-456'
const SIGN_UP = { ...CREDENTIALS, name: '' }

function mailSetup(deliver?: Deliver) {
  const letters: OutgoingLetter[] = []
  const mailer = createMailer(
    FROM,
    deliver ?? (async (letter) => letters.push(letter)),
  )
  return { ...setup({ mailer }), letters, mailer }
}

function linkIn(letter: OutgoingLetter | undefined): string {
  assert.ok(letter, 'лист')
  return letter.text.match(/https:\S+/)![0]
}

async function open(auth: Auth, link: string, cookie = '') {
  const response = await request(auth, link.slice(`${APP_URL}/auth`.length), {
    cookie,
  })
  assert.equal(response.status, 302)
  return {
    location: response.headers.get('location')!,
    cookie: cookiesOf(response, cookie),
    signedIn: response.headers
      .getSetCookie()
      .some((line) => line.includes('session_token=')),
  }
}

const signIn = (auth: Auth, password = CREDENTIALS.password) =>
  post(auth, '/sign-in/email', { email: CREDENTIALS.email, password })

async function emailOf(auth: Auth, cookie: string): Promise<string | null> {
  const response = await request(auth, '/get-session', { cookie })
  const body = (await response.json()) as { user: { email: string } } | null
  return body?.user.email ?? null
}

async function confirmedUser(auth: Auth, letters: OutgoingLetter[]) {
  await post(auth, '/sign-up/email', SIGN_UP)
  const { cookie } = await open(auth, linkIn(letters.at(-1)))
  return cookie
}

async function requestReset(auth: Auth, email = CREDENTIALS.email) {
  return post(auth, '/request-password-reset', { email })
}

function passTime(t: TestContext, seconds: number) {
  mock.timers.enable({ apis: ['Date'], now: Date.now() + seconds * 1000 })
  t.after(() => mock.timers.reset())
}

const ENV = {
  APP_URL,
  DATABASE_URL: 'postgresql://meridian_auth@db/postgres',
  BETTER_AUTH_SECRET: 's',
}

test('readAuthEnv: SMTP_URL і MAIL_FROM — лише разом, а чужа схема адреси зупиняє старт і не потрапляє в помилку', () => {
  const smtpUrl = 'smtps://user:secret@smtp.example.com:465'
  assert.deepEqual(
    readAuthEnv({ ...ENV, SMTP_URL: smtpUrl, MAIL_FROM: FROM }).mail,
    { smtpUrl, from: FROM },
  )
  assert.equal(readAuthEnv({ ...ENV, SMTP_URL: '', MAIL_FROM: '' }).mail, null)
  assert.throws(
    () => readAuthEnv({ ...ENV, SMTP_URL: smtpUrl }),
    /не задано змінні середовища: MAIL_FROM$/,
  )
  assert.throws(
    () => readAuthEnv({ ...ENV, MAIL_FROM: FROM }),
    /не задано змінні середовища: SMTP_URL$/,
  )
  for (const broken of [
    'user:secret@smtp',
    'https://user:secret@smtp.example.com',
    'smtps://user:secret#1@smtp.example.com',
    'smtps://',
  ]) {
    assert.throws(
      () => readAuthEnv({ ...ENV, SMTP_URL: broken, MAIL_FROM: FROM }),
      (error: Error) =>
        /smtp:\/\/ або smtps:\/\//.test(error.message) &&
        !error.message.includes('secret'),
      broken,
    )
  }
})

test('без пошти все як раніше: реєстрація одразу входить, непідтверджений вхід працює, а листових функцій немає', async () => {
  const { auth, db } = setup()
  const features = await request(auth, '/features')
  assert.deepEqual(await features.json(), { mail: false })

  const signedUp = await post(auth, '/sign-up/email', SIGN_UP)
  const cookie = cookiesOf(signedUp)
  assert.match(cookie, /session_token=/)
  assert.equal(db.user[0]!.emailVerified, false)
  assert.equal((await signIn(auth)).status, 200)

  assert.equal(
    await errorCode(await post(auth, '/sign-up/email', SIGN_UP)),
    'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL',
  )
  assert.equal(
    await errorCode(await requestReset(auth)),
    'RESET_PASSWORD_DISABLED',
  )
  assert.equal(
    await errorCode(
      await post(auth, '/send-verification-email', {
        email: CREDENTIALS.email,
      }),
    ),
    'VERIFICATION_EMAIL_NOT_ENABLED',
  )
  const change = await request(auth, '/change-email', {
    cookie,
    body: { newEmail: 'new@example.com' },
  })
  assert.equal(await errorCode(change), 'CHANGE_EMAIL_DISABLED')
})

test('з поштою /auth/features каже mail: true, а /auth/providers лишається списком', async () => {
  const { auth } = mailSetup()
  assert.deepEqual(await (await request(auth, '/features')).json(), {
    mail: true,
  })
  assert.deepEqual(await (await request(auth, '/providers')).json(), [])
})

test('реєстрація не входить до підтвердження: лист мовою інтерфейсу, вхід — EMAIL_NOT_VERIFIED з новим листом, посилання входить один раз', async () => {
  const { auth, db, letters } = mailSetup()
  const signedUp = await post(auth, '/sign-up/email', SIGN_UP, { locale: 'pl' })
  assert.equal(signedUp.status, 200)
  assert.equal(((await signedUp.json()) as { token: null }).token, null)
  assert.equal(db.session.length, 0)
  assert.equal(letters[0]!.to, CREDENTIALS.email)
  assert.equal(letters[0]!.from, FROM)
  assert.equal(letters[0]!.subject, 'Potwierdź e-mail dla Meridian')

  const refused = await signIn(auth)
  assert.equal(refused.status, 403)
  assert.equal(await errorCode(refused), 'EMAIL_NOT_VERIFIED')
  assert.equal(letters.length, 2)
  assert.equal(letters[1]!.subject, 'Підтвердіть пошту для Meridian')

  const first = await open(auth, linkIn(letters[0]))
  assert.equal(first.location, `${APP_URL}/login?mail=confirmed`)
  assert.equal(await emailOf(auth, first.cookie), CREDENTIALS.email)
  assert.equal(db.user[0]!.emailVerified, true)

  for (const letter of letters) {
    const again = await open(auth, linkIn(letter))
    assert.equal(again.location, `${APP_URL}/login?mail=confirmed`)
    assert.equal(again.signedIn, false)
  }
  assert.equal(db.session.length, 1)
  assert.equal((await signIn(auth)).status, 200)
})

test('неправильний пароль непідтвердженого акаунта — звичайна відмова без листа', async () => {
  const { auth, letters } = mailSetup()
  await post(auth, '/sign-up/email', SIGN_UP)
  const response = await signIn(auth, 'wrong-password')
  assert.equal(await errorCode(response), 'INVALID_EMAIL_OR_PASSWORD')
  assert.equal(letters.length, 1)
})

test('посилання підтвердження через 24 години не діє: повернення з TOKEN_EXPIRED, пошта не підтверджена', async (t) => {
  const { auth, db, letters } = mailSetup()
  await post(auth, '/sign-up/email', SIGN_UP)
  passTime(t, CONFIRM_LINK_SECONDS + 1)
  const { location, signedIn } = await open(auth, linkIn(letters[0]))
  assert.equal(location, `${APP_URL}/login?mail=confirmed&error=TOKEN_EXPIRED`)
  assert.equal(signedIn, false)
  assert.equal(db.user[0]!.emailVerified, false)
})

test('акаунт, заведений до ввімкнення пошти: відкрита сесія живе, новий вхід надсилає лист, і посилання впускає', async () => {
  const { withMode, letters, mailer, db } = mailSetup()
  const without = withMode('open', null)
  const oldCookie = cookiesOf(await post(without, '/sign-up/email', SIGN_UP))
  assert.equal(db.user[0]!.emailVerified, false)

  const auth = withMode('closed', mailer)
  assert.equal(await emailOf(auth, oldCookie), CREDENTIALS.email)
  assert.equal(await errorCode(await signIn(auth)), 'EMAIL_NOT_VERIFIED')
  assert.equal(letters.length, 1)
  const { cookie } = await open(auth, linkIn(letters[0]))
  assert.equal(await emailOf(auth, cookie), CREDENTIALS.email)
  assert.equal((await signIn(auth)).status, 200)
})

test('повторний лист підтвердження: та сама відповідь для невідомої, підтвердженої й непідтвердженої адреси', async () => {
  const { auth, letters } = mailSetup()
  const resend = async (email: string) => {
    const response = await post(auth, '/send-verification-email', { email })
    return [response.status, await response.json()]
  }
  await post(auth, '/sign-up/email', SIGN_UP)
  const unverified = await resend(CREDENTIALS.email)
  assert.equal(letters.length, 2)
  await open(auth, linkIn(letters[1]))
  assert.deepEqual(await resend(CREDENTIALS.email), unverified)
  assert.deepEqual(await resend('nobody@example.com'), unverified)
  assert.equal(letters.length, 2)
})

test('скидання пароля: новий пароль діє, старий — ні, усі сесії скинуто, посилання вдруге не працює', async () => {
  const { auth, db, letters } = mailSetup()
  const phone = await confirmedUser(auth, letters)
  const laptop = cookiesOf(await signIn(auth))
  assert.equal(db.session.length, 2)

  assert.equal((await requestReset(auth)).status, 200)
  const link = linkIn(letters.at(-1))
  const { location } = await open(auth, link)
  const page = new URL(location)
  assert.equal(page.origin + page.pathname, `${APP_URL}/reset-password`)
  const token = page.searchParams.get('token')!

  const save = (newPassword: string) =>
    post(auth, '/reset-password', { token, newPassword })
  assert.equal(await errorCode(await save('short')), 'PASSWORD_TOO_SHORT')
  assert.equal((await save(NEW_PASSWORD)).status, 200)

  assert.equal(db.session.length, 0)
  assert.equal(await emailOf(auth, phone), null)
  assert.equal(await emailOf(auth, laptop), null)
  assert.equal((await signIn(auth)).status, 401)
  assert.equal((await signIn(auth, NEW_PASSWORD)).status, 200)

  assert.equal(await errorCode(await save('password-789')), 'INVALID_TOKEN')
  assert.equal(
    (await open(auth, link)).location,
    `${APP_URL}/reset-password?error=INVALID_TOKEN`,
  )
})

test('скидання пароля підтверджує й пошту: лист прийшов на неї, тож другого не треба', async () => {
  const { auth, db, letters } = mailSetup()
  await post(auth, '/sign-up/email', SIGN_UP)
  await requestReset(auth)
  const { location } = await open(auth, linkIn(letters.at(-1)))
  const token = new URL(location).searchParams.get('token')!
  await post(auth, '/reset-password', { token, newPassword: NEW_PASSWORD })
  assert.equal(db.user[0]!.emailVerified, true)
  assert.equal((await signIn(auth, NEW_PASSWORD)).status, 200)
})

test('посилання скидання через годину не діє', async (t) => {
  const { auth, letters } = mailSetup()
  await confirmedUser(auth, letters)
  await requestReset(auth)
  const link = linkIn(letters.at(-1))
  const { location } = await open(auth, link)
  const token = new URL(location).searchParams.get('token')!

  passTime(t, RESET_LINK_SECONDS + 1)
  assert.equal(
    (await open(auth, link)).location,
    `${APP_URL}/reset-password?error=INVALID_TOKEN`,
  )
  const late = await post(auth, '/reset-password', {
    token,
    newPassword: NEW_PASSWORD,
  })
  assert.equal(await errorCode(late), 'INVALID_TOKEN')
})

test('«забув пароль» відповідає однаково й не раніше EVEN_ANSWER_MS для наявної та невідомої адреси, навіть коли SMTP висить', async () => {
  const sent: OutgoingLetter[] = []
  const { auth, db } = mailSetup((letter) => {
    sent.push(letter)
    return new Promise(() => {})
  })
  await post(auth, '/sign-up/email', SIGN_UP)
  db.user[0]!.emailVerified = true

  const ask = async (email: string) => {
    const started = performance.now()
    const response = await requestReset(auth, email)
    const ms = performance.now() - started
    return { ms, answer: [response.status, await response.text()] }
  }
  const known = await ask(CREDENTIALS.email)
  const unknown = await ask('nobody@example.com')
  assert.deepEqual(known.answer, unknown.answer)
  assert.ok(known.ms >= EVEN_ANSWER_MS - 5, `наявна: ${known.ms} мс`)
  assert.ok(unknown.ms >= EVEN_ANSWER_MS - 5, `невідома: ${unknown.ms} мс`)
  assert.deepEqual(
    sent.map(({ to }) => to),
    [CREDENTIALS.email, CREDENTIALS.email],
  )
})

test('реєстрація на зайняту адресу відповідає як нова, пароль не міняє, а власнику йде лист без токена', async () => {
  const { auth, db, letters } = mailSetup()
  const shape = async (response: Response) => {
    const { token, user } = (await response.json()) as {
      token: string | null
      user: { email: string; emailVerified: boolean }
    }
    return [response.status, token, user.email, user.emailVerified]
  }
  const fresh = await shape(await post(auth, '/sign-up/email', SIGN_UP))
  await open(auth, linkIn(letters[0]))
  const taken = await shape(
    await post(auth, '/sign-up/email', { ...SIGN_UP, password: NEW_PASSWORD }),
  )
  assert.deepEqual(taken, fresh)
  assert.equal(db.user.length, 1)
  assert.equal(letters.at(-1)!.subject, 'Акаунт у Meridian уже є')
  assert.equal(linkIn(letters.at(-1)), `${APP_URL}/login`)
  assert.equal((await signIn(auth, NEW_PASSWORD)).status, 401)
  assert.equal((await signIn(auth)).status, 200)
})

test('запити на листи з однієї IP — не більше десяти на годину, інша IP рахується окремо', async () => {
  const { auth } = mailSetup()
  const ip = clientIp()
  const ask = async (from: string) =>
    (
      await post(
        auth,
        '/request-password-reset',
        { email: 'nobody@example.com' },
        { ip: from },
      )
    ).status
  const statuses = await Promise.all(
    Array.from({ length: MAIL_REQUESTS_PER_HOUR + 1 }, () => ask(ip)),
  )
  assert.deepEqual(statuses.sort(), [
    ...Array<number>(MAIL_REQUESTS_PER_HOUR).fill(200),
    429,
  ])
  assert.equal(await ask(clientIp()), 200)
})

test('зміна пошти: дозвіл зі старої адреси, підтвердження з нової, і вхід — уже з новою', async () => {
  const { auth, db, letters } = mailSetup()
  const cookie = await confirmedUser(auth, letters)
  const newEmail = 'new@example.com'
  const changed = await request(auth, '/change-email', {
    cookie,
    body: { newEmail },
  })
  assert.equal(changed.status, 200)
  assert.equal(letters.at(-1)!.to, CREDENTIALS.email)
  assert.equal(db.user[0]!.email, CREDENTIALS.email)

  const approved = await open(auth, linkIn(letters.at(-1)), cookie)
  assert.equal(approved.location, `${APP_URL}/family?mail=approved`)
  assert.equal(letters.at(-1)!.to, newEmail)
  assert.equal(db.user[0]!.email, CREDENTIALS.email)

  const confirm = linkIn(letters.at(-1))
  const confirmed = await open(auth, confirm, cookie)
  assert.equal(confirmed.location, `${APP_URL}/family?mail=changed`)
  assert.equal(await emailOf(auth, cookie), newEmail)
  assert.equal(db.user[0]!.emailVerified, true)
  assert.equal((await signIn(auth)).status, 401)
  assert.equal(
    (
      await post(auth, '/sign-in/email', {
        email: newEmail,
        password: CREDENTIALS.password,
      })
    ).status,
    200,
  )

  assert.equal(
    (await open(auth, confirm)).location,
    `${APP_URL}/family?mail=changed&error=INVALID_TOKEN`,
  )
})

test('зміна пошти на зайняту адресу відповідає так само, але листа немає', async () => {
  const { auth, db, letters } = mailSetup()
  const cookie = await confirmedUser(auth, letters)
  await post(auth, '/sign-up/email', { ...SIGN_UP, email: 'taken@example.com' })
  const sentBefore = letters.length
  const response = await request(auth, '/change-email', {
    cookie,
    body: { newEmail: 'taken@example.com' },
  })
  assert.deepEqual(await response.json(), { status: true })
  assert.equal(letters.length, sentBefore)
  assert.equal(db.user[0]!.email, CREDENTIALS.email)
})

test('журнал без адрес, посилань і токенів протягом усього шляху', async (t) => {
  const lines: string[] = []
  for (const level of ['log', 'info', 'warn', 'error'] as const) {
    t.mock.method(console, level, (...parts: unknown[]) =>
      lines.push(parts.map(String).join(' ')),
    )
  }
  const { auth, letters } = mailSetup()
  const cookie = await confirmedUser(auth, letters)
  await post(auth, '/sign-up/email', SIGN_UP)
  await signIn(auth, 'wrong-password')
  for (let i = 0; i < 4; i += 1) await requestReset(auth)
  await requestReset(auth, 'nobody@example.com')
  await request(auth, '/change-email', {
    cookie,
    body: { newEmail: 'new@example.com' },
  })
  await open(auth, linkIn(letters.at(-1)), cookie)
  assert.ok(lines.length > 0)
  assert.doesNotMatch(lines.join('\n'), /@example\.com|token=|https:/)
})
