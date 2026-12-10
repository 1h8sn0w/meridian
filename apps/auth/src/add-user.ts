import {
  addUser,
  authOptions,
  createAuth,
  createPool,
  familyLookup,
  readAuthEnv,
} from './auth.ts'

const email = process.argv[2]
if (!email) {
  console.error('використання: node src/add-user.ts <email>')
  process.exit(2)
}

const env = readAuthEnv()
const pool = createPool(env.databaseUrl)
const auth = createAuth(
  authOptions({ ...env, signUp: 'open' }, pool, familyLookup(pool)),
)

try {
  console.log(`${email}\n${await addUser(auth, email)}`)
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  await pool.end()
}
