import http from 'node:http'
import { toNodeHandler } from 'better-auth/node'
import {
  authOptions,
  createAuth,
  createPool,
  familyLookup,
  readAuthEnv,
} from './auth.ts'
import { assertSchema, ensureSigningKey } from './startup.ts'

const PORT = 3000

const env = readAuthEnv()
const pool = createPool(env.databaseUrl)
const options = authOptions(env, pool, familyLookup(pool))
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
  console.log(`auth слухає :${PORT}`)
})

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    server.close(() => void pool.end())
  })
}
