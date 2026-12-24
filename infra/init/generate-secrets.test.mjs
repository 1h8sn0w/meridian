import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const SCRIPT = fileURLToPath(new URL('generate-secrets.mjs', import.meta.url))

const KEYS = [
  'POSTGRES_PASSWORD',
  'BETTER_AUTH_SECRET',
  'MERIDIAN_AUTH_PASSWORD',
  'AUTHENTICATOR_PASSWORD',
]

let dir
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'secrets-'))
  mkdirSync(path.join(dir, 'secrets'))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

const run = () =>
  execFileSync(process.execPath, [SCRIPT], {
    env: { ...process.env, SECRETS_ROOT: dir },
    encoding: 'utf8',
  })
const read = (file) => readFileSync(path.join(dir, file), 'utf8')
const appEnv = () => read('secrets/app.env')
const valueOf = (name) => appEnv().match(new RegExp(`^${name}=(.+)$`, 'm'))[1]
const keys = (text) =>
  text
    .split('\n')
    .filter((line) => /^[A-Z_]+=/.test(line))
    .map((line) => line.slice(0, line.indexOf('=')))

test('порожній том отримує секрет Better Auth і окремий пароль кожної ролі, без JWT_SECRET', () => {
  run()
  assert.deepEqual(keys(appEnv()), KEYS)
  assert.equal(new Set(KEYS.map(valueOf)).size, KEYS.length)
})

test('auth і PostgREST отримують лише свій пароль, без пароля суперкористувача', () => {
  run()
  const auth = read('auth-secrets/auth.env')
  const rest = read('rest-secrets/postgrest.conf')
  assert.deepEqual(keys(auth), ['DATABASE_URL', 'BETTER_AUTH_SECRET'])
  assert.ok(
    auth.includes(`meridian_auth:${valueOf('MERIDIAN_AUTH_PASSWORD')}@`),
  )
  assert.ok(
    rest.includes(`authenticator:${valueOf('AUTHENTICATOR_PASSWORD')}@`),
  )
  for (const text of [auth, rest])
    assert.ok(!text.includes(valueOf('POSTGRES_PASSWORD')))
  assert.ok(!rest.includes(valueOf('BETTER_AUTH_SECRET')))
})

test('том зі старого стека втрачає JWT_SECRET і ANON_KEY, отримує паролі ролей, решта значень та сама', () => {
  writeFileSync(path.join(dir, 'secrets/postgrest.conf'), 'db-uri = "pg1"\n')
  writeFileSync(
    path.join(dir, 'secrets/app.env'),
    '# шапка\nPOSTGRES_PASSWORD=pg1\nJWT_SECRET=old\nANON_KEY=eyJold\nBETTER_AUTH_SECRET=ba1\n',
  )
  const out = run()
  assert.ok(
    appEnv().startsWith(
      '# шапка\nPOSTGRES_PASSWORD=pg1\nBETTER_AUTH_SECRET=ba1\nMERIDIAN_AUTH_PASSWORD=',
    ),
  )
  assert.deepEqual(keys(appEnv()), KEYS)
  assert.ok(!existsSync(path.join(dir, 'secrets/postgrest.conf')))
  assert.match(out, /прибрано застарілі: JWT_SECRET, ANON_KEY/)
})

test('повторний запуск не змінює app.env', () => {
  run()
  const first = appEnv()
  assert.match(run(), /не чіпаємо/)
  assert.equal(appEnv(), first)
})
