import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const SCRIPT = fileURLToPath(new URL('generate-secrets.mjs', import.meta.url))

let dir
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'secrets-'))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

const run = () =>
  execFileSync(process.execPath, [SCRIPT], {
    env: { ...process.env, SECRETS_DIR: dir },
    encoding: 'utf8',
  })
const appEnv = () => readFileSync(path.join(dir, 'app.env'), 'utf8')
const keys = (text) =>
  text
    .split('\n')
    .filter((line) => /^[A-Z_]+=/.test(line))
    .map((line) => line.slice(0, line.indexOf('=')))

test('порожній том отримує пароль бази й секрет Better Auth, без JWT_SECRET', () => {
  run()
  assert.deepEqual(keys(appEnv()), ['POSTGRES_PASSWORD', 'BETTER_AUTH_SECRET'])
})

test('том зі стека GoTrue втрачає JWT_SECRET і ANON_KEY, решта значень та сама', () => {
  writeFileSync(
    path.join(dir, 'app.env'),
    '# шапка\nPOSTGRES_PASSWORD=pg1\nJWT_SECRET=old\nANON_KEY=eyJold\nBETTER_AUTH_SECRET=ba1\n',
  )
  const out = run()
  assert.equal(
    appEnv(),
    '# шапка\nPOSTGRES_PASSWORD=pg1\nBETTER_AUTH_SECRET=ba1\n',
  )
  assert.match(out, /прибрано застарілі: JWT_SECRET, ANON_KEY/)
})

test('повторний запуск не змінює app.env', () => {
  run()
  const first = appEnv()
  assert.match(run(), /не чіпаємо/)
  assert.equal(appEnv(), first)
})
