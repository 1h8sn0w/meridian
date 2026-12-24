#!/usr/bin/env node

import { randomBytes } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const ROOT = process.env.SECRETS_ROOT ?? '/'
const ENV_FILE = path.join(ROOT, 'secrets/app.env')
const AUTH_FILE = path.join(ROOT, 'auth-secrets/auth.env')
const PGRST_FILE = path.join(ROOT, 'rest-secrets/postgrest.conf')
const HEADER =
  '# Згенеровано автоматично сервісом `init`. Не редагувати руками.'

const parseEnv = (text) =>
  Object.fromEntries(
    text
      .split('\n')
      .filter((line) => /^[A-Z_]+=/.test(line))
      .map((line) => {
        const at = line.indexOf('=')
        return [line.slice(0, at), line.slice(at + 1)]
      }),
  )

for (const file of [ENV_FILE, AUTH_FILE, PGRST_FILE])
  mkdirSync(path.dirname(file), { recursive: true })

const RETIRED = /^(JWT_SECRET|ANON_KEY)=/

const storedText = existsSync(ENV_FILE)
  ? readFileSync(ENV_FILE, 'utf8')
  : `${HEADER}\n`
const storedLines = storedText.split('\n')
const removed = storedLines
  .filter((line) => RETIRED.test(line))
  .map((line) => line.slice(0, line.indexOf('=')))
const envText = storedLines.filter((line) => !RETIRED.test(line)).join('\n')
const env = parseEnv(envText)
const added = []

function ensure(name, generate) {
  if (env[name]) return
  env[name] = generate()
  added.push(name)
}

ensure('POSTGRES_PASSWORD', () => randomBytes(24).toString('hex'))
ensure('BETTER_AUTH_SECRET', () => randomBytes(32).toString('hex'))
ensure('MERIDIAN_AUTH_PASSWORD', () => randomBytes(24).toString('hex'))
ensure('AUTHENTICATOR_PASSWORD', () => randomBytes(24).toString('hex'))

if (added.length > 0 || removed.length > 0) {
  writeFileSync(
    ENV_FILE,
    `${envText.endsWith('\n') ? envText : `${envText}\n`}${added
      .map((name) => `${name}=${env[name]}\n`)
      .join('')}`,
    { mode: 0o644 },
  )
}

writeFileSync(
  AUTH_FILE,
  [
    HEADER,
    `DATABASE_URL=postgresql://meridian_auth:${env.MERIDIAN_AUTH_PASSWORD}@db:5432/postgres`,
    `BETTER_AUTH_SECRET=${env.BETTER_AUTH_SECRET}`,
    '',
  ].join('\n'),
  { mode: 0o644 },
)

writeFileSync(
  PGRST_FILE,
  [
    HEADER,
    `db-uri = "postgres://authenticator:${env.AUTHENTICATOR_PASSWORD}@db:5432/postgres"`,
    'db-schemas = "public"',
    'db-anon-role = "anon"',
    'db-use-legacy-gucs = false',
    'db-pre-config = "postgrest.pre_config"',
    'jwt-aud = "meridian"',
    'server-port = 3000',
    '',
  ].join('\n'),
  { mode: 0o644 },
)

rmSync(path.join(ROOT, 'secrets/postgrest.conf'), { force: true })

console.log(
  added.length > 0
    ? `секрети додано: ${added.join(', ')}`
    : `секрети вже є (${ENV_FILE}) — не чіпаємо`,
)
if (removed.length > 0) console.log(`прибрано застарілі: ${removed.join(', ')}`)
console.log(`${AUTH_FILE} і ${PGRST_FILE} переписано`)
