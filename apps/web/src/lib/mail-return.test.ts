import { test } from 'node:test'
import assert from 'node:assert/strict'

import { readMailReturn } from './mail-return.ts'
import { withoutRedirectError } from './oauth.ts'

const ORIGIN = 'https://app.example.com'

test('повернення з листа: вид із ?mail=, невдача — коли сервер додав error', () => {
  assert.deepEqual(readMailReturn(ORIGIN + '/login?mail=confirmed'), {
    kind: 'confirmed',
    failed: false,
  })
  assert.deepEqual(
    readMailReturn(ORIGIN + '/family?mail=changed&error=TOKEN_EXPIRED'),
    { kind: 'changed', failed: true },
  )
})

test('без ?mail= чи з чужим значенням повернення немає', () => {
  assert.equal(readMailReturn(ORIGIN + '/login?error=account_not_linked'), null)
  assert.equal(readMailReturn(ORIGIN + '/login?mail=<b>'), null)
})

test('позначка повернення з листа зникає з адреси разом із помилкою', () => {
  assert.equal(
    withoutRedirectError(ORIGIN + '/family?mail=changed&error=x&tab=1'),
    ORIGIN + '/family?tab=1',
  )
})
