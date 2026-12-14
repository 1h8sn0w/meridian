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

test('ownTree віддає uid Caddy сам том і все в ньому, включно з вкладеними теками', () => {
  mkdirSync(path.join(dir, 'caddy/pki'), { recursive: true })
  writeFileSync(path.join(dir, 'caddy/pki/root.key'), 'k')
  const calls = []
  ownTree(dir, (file, uid, gid) =>
    calls.push(`${path.relative(dir, file)} ${uid}:${gid}`),
  )
  assert.deepEqual(calls.sort(), [
    ` ${CADDY_UID}:${CADDY_UID}`,
    `caddy ${CADDY_UID}:${CADDY_UID}`,
    `caddy/pki ${CADDY_UID}:${CADDY_UID}`,
    `caddy/pki/root.key ${CADDY_UID}:${CADDY_UID}`,
  ])
})

test('uid томів Caddy той самий, від якого працює образ caddy', () => {
  const dockerfile = readFileSync(DOCKERFILE, 'utf8')
  assert.match(dockerfile, new RegExp(`^USER ${CADDY_UID}$`, 'm'))
  assert.match(dockerfile, new RegExp(`adduser .*-u ${CADDY_UID} `))
})
