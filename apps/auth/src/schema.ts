import { getMigrations } from 'better-auth/db/migration'
import { authOptions, createPool, familyLookup, readAuthEnv } from './auth.ts'

const env = readAuthEnv({
  APP_URL: 'http://localhost',
  BETTER_AUTH_SECRET: 'schema-only-secret-schema-only-secret',
  ...process.env,
})
const pool = createPool(env.databaseUrl)

try {
  const plan = await getMigrations(
    authOptions(env, pool, familyLookup(pool)),
    { throwOnUnsafe: false },
  )
  process.stdout.write(`${await plan.compileMigrations()}\n`)
} finally {
  await pool.end()
}
