#!/usr/bin/env node

import { lchownSync, readdirSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

export const CADDY_UID = 903

export function ownTree(root, chown = lchownSync) {
  for (const entry of ['', ...readdirSync(root, { recursive: true })])
    chown(path.join(root, entry), CADDY_UID, CADDY_UID)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  ownTree('/caddy-data')
  ownTree('/caddy-config')
  console.log(`томи Caddy віддано uid ${CADDY_UID}`)
}
