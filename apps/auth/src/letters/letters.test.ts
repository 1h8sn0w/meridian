import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  LETTER_KINDS,
  LETTER_LOCALES,
  letterLocale,
  LOGO,
  renderLetter,
} from './letters.ts'

const URL_WITH_QUERY = 'https://meridian.example/auth/x?token=t&callbackURL=y'

const LINK_IN_HTML = URL_WITH_QUERY.replace('&', '&amp;')

const LETTERS = LETTER_LOCALES.flatMap((locale) =>
  LETTER_KINDS.map((kind) => ({
    locale,
    kind,
    ...renderLetter(kind, locale, URL_WITH_QUERY),
  })),
)

test('кожен лист кожною мовою має власну тему, посилання в тексті й у HTML і жодних зовнішніх ресурсів', () => {
  for (const { locale, text, html } of LETTERS) {
    assert.ok(text.includes(URL_WITH_QUERY))
    assert.doesNotMatch(text, /<|&nbsp;|cid:/)
    assert.ok(html.includes(`<html lang="${locale}">`))
    assert.doesNotMatch(html, /<link|<script|url\(/i)
    assert.deepEqual(html.match(/src="[^"]*"/g), [`src="cid:${LOGO.cid}"`])
    assert.deepEqual(
      [...new Set(html.match(/https?:\/\/[^/"<]+/g))],
      ['https://meridian.example'],
    )
  }
  assert.equal(
    new Set(LETTERS.map(({ subject }) => subject)).size,
    LETTERS.length,
  )
})

test('усі листи мають один макет і різняться лише текстами', () => {
  const layouts = LETTERS.map(({ locale, html }) =>
    html.replace(`lang="${locale}"`, '').replace(/>[^<]+</g, '><'),
  )
  assert.equal(new Set(layouts).size, 1)
})

test('у кожному листі є кнопка, запасне посилання і виділене запитання', () => {
  for (const { locale, kind, html } of LETTERS) {
    const at = `${locale} ${kind}`
    const links = [...html.matchAll(/<a href="([^"]*)"[^>]*>([^<]+)<\/a>/g)]
    assert.deepEqual(
      links.map(([, href]) => href),
      [LINK_IN_HTML, LINK_IN_HTML],
      at,
    )
    assert.notEqual(links[0]![2], LINK_IN_HTML, at)
    assert.equal(links[1]![2], LINK_IN_HTML, at)
    assert.match(html, /\?[^<]*:<br><a href=/, at)
    assert.match(html, /<strong[^>]*>[^<?]+\?<\/strong> \S/, at)
  }
})

test('листи називають «Забули пароль?» так само, як кнопка на екрані входу цією мовою', () => {
  for (const locale of LETTER_LOCALES) {
    const dictionary = readFileSync(
      new URL(`../../../web/src/lib/i18n/${locale}.ts`, import.meta.url),
      'utf8',
    )
    const label = dictionary.match(/^ {4}forgot: '(.+)',$/m)?.[1]
    assert.ok(label, `mail.forgot у ${locale}.ts`)
    for (const kind of ['account-exists', 'change-approve'] as const) {
      const { text } = renderLetter(kind, locale, URL_WITH_QUERY)
      assert.ok(text.includes(label), `${locale} ${kind}`)
    }
  }
})

test('адреса в HTML екранується', () => {
  const { html } = renderLetter('reset', 'uk', 'https://a/"><b>&')
  assert.equal(html.split('https://a/&quot;&gt;&lt;b&gt;&amp;').length - 1, 3)
  assert.doesNotMatch(html, /<b>/)
})

test('однолітерне слово й число не лишаються самі в кінці рядка', () => {
  const { html } = renderLetter('reset', 'uk', URL_WITH_QUERY)
  assert.ok(html.includes('пароль у&nbsp;Meridian'))
  assert.ok(html.includes('й&nbsp;діє 1&nbsp;годину'))
})

test('мова листа — перша підтримувана з Accept-Language, інакше українська', () => {
  assert.equal(letterLocale('pl'), 'pl')
  assert.equal(letterLocale('fr-FR, de-DE;q=0.8, en;q=0.5'), 'de')
  assert.equal(letterLocale('fr'), 'uk')
  assert.equal(letterLocale(null), 'uk')
})
