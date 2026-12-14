#!/usr/bin/env node

import { lchownSync, readdirSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

export const CADDY_UID = 903

export function ownTree(root, uid, chown = lchownSync) {
  const paths = [
    root,
    ...readdirSync(root, { recursive: true }).map((entry) =>
      path.join(root, entry),
    ),
  ]
  for (const file of paths) chown(file, uid, uid)
  return paths.length
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const owned = ['/caddy-data', '/caddy-config'].map(
    (root) => `${root}: ${ownTree(root, CADDY_UID)}`,
  )
  console.log(`томи Caddy віддано uid ${CADDY_UID} (${owned.join(', ')})`)
}
