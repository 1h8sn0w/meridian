import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { LETTER_KINDS, LETTER_LOCALES, LOGO, renderLetter } from './letters.ts'

const LINK =
  'https://meridian.example/auth/reset-password/EXAMPLE?callbackURL=https%3A%2F%2Fmeridian.example%2Freset-password'

const dir = process.argv[2] ?? mkdtempSync(path.join(tmpdir(), 'letters-'))
const logo = `data:image/png;base64,${LOGO.content.toString('base64')}`

for (const kind of LETTER_KINDS) {
  for (const locale of LETTER_LOCALES) {
    const { html } = renderLetter(kind, locale, LINK)
    writeFileSync(
      path.join(dir, `${kind}.${locale}.html`),
      html.replace(`cid:${LOGO.cid}`, logo),
    )
  }
}
console.log(dir)
