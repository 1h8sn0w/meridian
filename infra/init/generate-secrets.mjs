#!/usr/bin/env node

import { createHmac, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const DIR = process.env.SECRETS_DIR ?? '/secrets'
const ENV_FILE = path.join(DIR, 'app.env')
const PGRST_FILE = path.join(DIR, 'postgrest.conf')

const TEN_YEARS_SECONDS = 10 * 365 * 24 * 60 * 60

const b64url = (value) => Buffer.from(value).toString('base64url')

function signJwt(payload, secret) {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body = b64url(JSON.stringify(payload))
  const signature = createHmac('sha256', secret)
    .update(`${header}.${body}`)
    .digest()
  return `${header}.${body}.${b64url(signature)}`
}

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

const envText = existsSync(ENV_FILE)
  ? readFileSync(ENV_FILE, 'utf8')
  : '# Згенеровано автоматично сервісом `init`. Не редагувати руками.\n'
const env = parseEnv(envText)
const added = []

function ensure(name, generate) {
  if (env[name]) return
  env[name] = generate()
  added.push(name)
}

ensure('POSTGRES_PASSWORD', () => randomBytes(24).toString('hex'))
ensure('JWT_SECRET', () => randomBytes(32).toString('hex'))
ensure('ANON_KEY', () => {
  const issuedAt = Math.floor(Date.now() / 1000)
  return signJwt(
    {
      role: 'anon',
      iss: 'supabase',
      iat: issuedAt,
      exp: issuedAt + TEN_YEARS_SECONDS,
    },
    env.JWT_SECRET,
  )
})
ensure('BETTER_AUTH_SECRET', () => randomBytes(32).toString('hex'))

if (added.length > 0) {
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
console.log(`${PGRST_FILE} переписано`)
