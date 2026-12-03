import type { BetterAuthOptions } from 'better-auth'
import { getMigrations } from 'better-auth/db/migration'
import type { Auth } from './auth.ts'

type MigrationPlan = Awaited<ReturnType<typeof getMigrations>>

export function schemaDrift(
  plan: Pick<
    MigrationPlan,
    | 'toBeCreated'
    | 'toBeAdded'
    | 'toBeAddedIndexes'
    | 'unsafeChanges'
    | 'schemaProblems'
  >,
): string[] {
  return [
    ...plan.toBeCreated.map(({ table }) => `немає таблиці ${table}`),
    ...plan.toBeAdded.map(
      ({ table, fields }) =>
        `у таблиці ${table} бракує колонок: ${Object.keys(fields).join(', ')}`,
    ),
    ...plan.toBeAddedIndexes.map(
      ({ table, name }) => `у таблиці ${table} бракує індексу ${name}`,
    ),
    ...plan.unsafeChanges,
    ...plan.schemaProblems,
  ]
}

export class SchemaDriftError extends Error {
  readonly drift: string[]

  constructor(drift: string[]) {
    super(
      [
        'схема authn не збігається з конфігом Better Auth:',
        ...drift.map((line) => `  - ${line}`),
        'Потрібна нова міграція в packages/db/migrations (SQL дає `pnpm --filter @meridian/auth schema`).',
      ].join('\n'),
    )
    this.name = 'SchemaDriftError'
    this.drift = drift
  }
}

export async function assertSchema(options: BetterAuthOptions): Promise<void> {
  const drift = schemaDrift(
    await getMigrations(options, { throwOnUnsafe: false }),
  )
  if (drift.length > 0) throw new SchemaDriftError(drift)
}

export async function ensureSigningKey(auth: Auth): Promise<void> {
  await auth.api.signJWT({ body: { payload: { sub: 'startup' } } })
}
