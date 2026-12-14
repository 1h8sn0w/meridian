import assert from 'node:assert/strict'
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { CADDY_UID, ownTree } from './own-caddy-volumes.mjs'

const DOCKERFILE = fileURLToPath(new URL('../web.Dockerfile', import.meta.url))

let dir
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'caddy-volumes-'))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

test('ownTree віддає uid сам том і все в ньому, включно з вкладеними теками', () => {
  mkdirSync(path.join(dir, 'caddy/pki/authorities/local'), { recursive: true })
  writeFileSync(path.join(dir, 'caddy/pki/authorities/local/root.key'), 'k')
  const calls = []
  const count = ownTree(dir, 903, (file, uid, gid) =>
    calls.push([path.relative(dir, file), uid, gid]),
  )
  assert.equal(count, 6)
  assert.deepEqual(calls[0], ['', 903, 903])
  assert.ok(
    calls.some(
      ([file]) => file === path.join('caddy/pki/authorities/local/root.key'),
    ),
  )
  assert.ok(calls.every(([, uid, gid]) => uid === 903 && gid === 903))
})

test('uid томів Caddy той самий, від якого працює образ caddy', () => {
  const dockerfile = readFileSync(DOCKERFILE, 'utf8')
  assert.match(dockerfile, new RegExp(`^USER ${CADDY_UID}$`, 'm'))
  assert.match(dockerfile, new RegExp(`adduser .*-u ${CADDY_UID} `))
})
