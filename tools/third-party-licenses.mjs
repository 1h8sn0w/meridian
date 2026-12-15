import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)))
const webRoot = repoRoot + '/apps/web'

function licenseOf(json) {
  const value = json.license
  if (typeof value === 'string' && value.trim()) return value.trim()
  if (value && typeof value.type === 'string' && value.type.trim()) {
    return value.type.trim()
  }
  const first = Array.isArray(json.licenses) ? json.licenses[0] : undefined
  if (typeof first === 'string' && first.trim()) return first.trim()
  if (first && typeof first.type === 'string' && first.type.trim()) {
    return first.type.trim()
  }
  return ''
}

function licenseFile(dir) {
  for (const name of ['LICENSE', 'LICENSE.md', 'LICENSE.txt']) {
    const path = join(dir, name)
    if (!existsSync(path)) continue
    const head = readFileSync(path, 'utf8').slice(0, 120)
    if (head.startsWith('MIT License')) return 'MIT'
    if (head.includes('Apache License')) return 'Apache-2.0'
  }
  return ''
}

function findPackageJson(name, from) {
  let dir = from
  for (;;) {
    const candidate = join(dir, 'node_modules', name, 'package.json')
    if (existsSync(candidate)) return candidate
    const parent = dirname(dir)
    if (parent === dir) return null
    dir = parent
  }
}

export function collectThirdParty(root = webRoot) {
  const rootPkg = JSON.parse(readFileSync(root + '/package.json', 'utf8'))
  const seen = new Set()
  const found = []

  function visit(name, from) {
    const linked = findPackageJson(name, from)
    if (!linked) return
    const pkgJson = realpathSync(linked)
    if (seen.has(pkgJson)) return
    seen.add(pkgJson)
    const json = JSON.parse(readFileSync(pkgJson, 'utf8'))
    if (json.name !== rootPkg.name) {
      found.push({
        name: json.name,
        license: licenseOf(json) || licenseFile(dirname(pkgJson)),
      })
    }
    const next = dirname(pkgJson)
    for (const dep of Object.keys(json.dependencies ?? {})) visit(dep, next)
  }

  for (const dep of Object.keys(rootPkg.dependencies ?? {})) visit(dep, root)
  found.sort((a, b) =>
    a.license === b.license
      ? a.name < b.name
        ? -1
        : a.name > b.name
          ? 1
          : 0
      : a.license < b.license
        ? -1
        : 1,
  )
  return found
}

export function mitLicenseText() {
  return readFileSync(repoRoot + '/LICENSE', 'utf8').replace(/\n$/, '')
}

function render(packages, mit) {
  const body = packages
    .map(
      (pkg) =>
        `  { name: ${JSON.stringify(pkg.name)}, license: ${JSON.stringify(pkg.license)} },`,
    )
    .join('\n')
  return `export type ThirdPartyPackage = { name: string; license: string }

export const mitLicense = ${JSON.stringify(mit)}

export const thirdPartyPackages: ThirdPartyPackage[] = [
${body}
]
`
}

function evalLiteral(source, marker, until) {
  const start = source.indexOf(marker)
  if (start < 0) throw new Error('у third-party.ts немає ' + marker)
  const rest = source.slice(start + marker.length)
  const end = until ? rest.indexOf(until) : rest.length
  const expr = (end < 0 ? rest : rest.slice(0, end)).trim().replace(/;$/, '')
  return Function('return (' + expr + ')')()
}

function packagesFromSource(source) {
  return evalLiteral(
    source,
    'export const thirdPartyPackages: ThirdPartyPackage[] =',
    null,
  )
}

function mitFromSource(source) {
  return evalLiteral(
    source,
    'export const mitLicense =',
    '\nexport const thirdPartyPackages',
  )
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = fileURLToPath(
    new URL('../apps/web/src/legal/third-party.ts', import.meta.url),
  )
  const { readFileSync: read, writeFileSync } = await import('node:fs')
  const packages = collectThirdParty()
  const mit = mitLicenseText()
  if (process.argv.includes('--check')) {
    const source = read(out, 'utf8')
    const samePackages =
      JSON.stringify(packagesFromSource(source)) === JSON.stringify(packages)
    const sameMit = mitFromSource(source) === mit
    if (!samePackages || !sameMit) {
      console.error('third-party.ts відстав від node_modules або LICENSE')
      process.exit(1)
    }
  } else {
    writeFileSync(out, render(packages, mit))
  }
}
