import { test } from 'node:test'
import assert from 'node:assert/strict'

import { buildVersion } from './build-version.ts'

const COMMIT = 'e4c0ff6a1b2c3d4e5f60718293a4b5c6d7e8f901'

test('збірка з тегом — версія і короткий коміт', () => {
  assert.equal(buildVersion(COMMIT, 'v2.1.0'), 'v2.1.0 · e4c0ff6')
})

test('тег невідомий — лише короткий коміт', () => {
  assert.equal(buildVersion(COMMIT, ''), 'e4c0ff6')
  assert.equal(buildVersion(COMMIT), 'e4c0ff6')
})

test('збірка без коміту — dev, навіть якщо версію задано', () => {
  assert.equal(buildVersion(), 'dev')
  assert.equal(buildVersion('', ''), 'dev')
  assert.equal(buildVersion('', 'v2.1.0'), 'dev')
})
