#!/usr/bin/env node

import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const DIR = process.env.SECRETS_DIR ?? '/secrets'
const ENV_FILE = path.join(DIR, 'app.env')
const PGRST_FILE = path.join(DIR, 'postgrest.conf')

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

mkdirSync(DIR, { recursive: true })

const RETIRED = /^(JWT_SECRET|ANON_KEY)=/

const storedText = existsSync(ENV_FILE)
  ? readFileSync(ENV_FILE, 'utf8')
  : '# Згенеровано автоматично сервісом `init`. Не редагувати руками.\n'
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
  PGRST_FILE,
  [
    '# Згенеровано автоматично сервісом `init`. Не редагувати руками.',
    `db-uri = "postgres://authenticator:${env.POSTGRES_PASSWORD}@db:5432/postgres"`,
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

console.log(
  added.length > 0
    ? `секрети додано: ${added.join(', ')}`
    : `секрети вже є (${ENV_FILE}) — не чіпаємо`,
)
if (removed.length > 0) console.log(`прибрано застарілі: ${removed.join(', ')}`)
console.log(`${PGRST_FILE} переписано`)
