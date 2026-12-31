import http from 'node:http'
import { toNodeHandler } from 'better-auth/node'
import {
  authOptions,
  createAuth,
  createPool,
  familyLookup,
  readAuthEnv,
} from './auth.ts'
import { createMailer, smtpDelivery } from './mailer.ts'
import { assertSchema, ensureSigningKey } from './startup.ts'

const PORT = 3000

const env = readAuthEnv()
const pool = createPool(env.databaseUrl)
const mailer =
  env.mail && createMailer(env.mail.from, smtpDelivery(env.mail.smtpUrl))
const options = authOptions(env, pool, familyLookup(pool), mailer)
const auth = createAuth(options)

try {
  await assertSchema(options)
  await ensureSigningKey(auth)
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  await pool.end()
  process.exit(1)
}

const server = http.createServer(toNodeHandler(auth)).listen(PORT, () => {
  console.log(
    `auth слухає :${PORT}, листи ${mailer ? 'увімкнено' : 'вимкнено'}`,
  )
})

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    server.close(() => void pool.end())
  })
}
