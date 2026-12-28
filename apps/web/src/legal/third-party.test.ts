import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { OAUTH_PROVIDERS } from '../lib/auth-api.ts'
import { legalDe, legalEn, legalPl, legalUk } from '../lib/i18n/legal.ts'
import { isLegalPath, LEGAL_PATHS } from '../lib/legal-path.ts'
import { installationName } from '../lib/public-env.ts'
import { mitLicense, thirdPartyPackages } from './third-party.ts'

const repoRoot = fileURLToPath(new URL('../../../..', import.meta.url)).replace(
  /\/$/,
  '',
)

test('назва інсталяції порожня — Meridian, інакше як задано', () => {
  assert.equal(installationName(''), 'Meridian')
  assert.equal(installationName('   '), 'Meridian')
  assert.equal(installationName('Kitchen'), 'Kitchen')
})

test('сторінки політики відкриті без входу', () => {
  assert.deepEqual(LEGAL_PATHS, ['/privacy', '/terms', '/license'])
  assert.equal(isLegalPath('/privacy'), true)
  assert.equal(isLegalPath('/terms'), true)
  assert.equal(isLegalPath('/license'), true)
  assert.equal(isLegalPath('/'), false)
  assert.equal(isLegalPath('/privacy/extra'), false)
  const gate = readFileSync(
    new URL('../components/AppGate.tsx', import.meta.url),
    'utf8',
  )
  assert.match(gate, /isLegalPath\(path\)/)
})

test('футер є на вході й у сімʼї і не на робочих екранах', () => {
  const read = (name: string) =>
    readFileSync(new URL('../components/' + name, import.meta.url), 'utf8')
  assert.match(read('AuthScreen.tsx'), /<LegalFooter \/>/)
  assert.match(read('FamilyScreen.tsx'), /<LegalFooter \/>/)
  assert.doesNotMatch(read('TodayScreen.tsx'), /LegalFooter/)
  assert.doesNotMatch(read('WeekScreen.tsx'), /LegalFooter/)
  assert.doesNotMatch(read('MealsScreen.tsx'), /LegalFooter/)
})

test('українська політика називає пошту, cookie, не медичну пораду і MIT', () => {
  assert.match(legalUk.privacyData, /пошти/)
  assert.match(legalUk.privacyCookies, /cookie/)
  assert.match(legalUk.privacyDelete, /немає/)
  assert.match(legalUk.termsNotMedical, /не медична порада/)
  assert.match(legalUk.licenseIntro('Meridian'), /MIT/)
  for (const copy of [legalUk, legalEn, legalPl, legalDe]) {
    assert.equal(copy.copyright(2026), '© 2026 {appName}')
    assert.match(copy.buildToggle('Meridian'), /^Meridian: ./)
    assert.match(copy.privacyIntro('Meridian'), /Meridian/)
    assert.match(copy.operator('Meridian', 'a@example.com'), /a@example.com/)
  }
})

test('політика чотирма мовами називає кожного провайдера входу', () => {
  for (const copy of [legalUk, legalEn, legalPl, legalDe]) {
    for (const provider of OAUTH_PROVIDERS) {
      assert.match(copy.privacyData, new RegExp(provider, 'i'))
    }
  }
})

test('список пакунків і текст MIT збігаються з репозиторієм', () => {
  assert.ok(thirdPartyPackages.length > 10)
  assert.match(mitLicense, /^MIT License/)
  const result = spawnSync(
    process.execPath,
    ['tools/third-party-licenses.mjs', '--check'],
    { cwd: repoRoot, encoding: 'utf8' },
  )
  assert.equal(result.status, 0, result.stdout + result.stderr)
})
