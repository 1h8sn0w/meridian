import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { LETTER_LOCALES, letterLocale, renderLetter } from './letters.ts'
import type { LetterKind } from './letters.ts'

const KINDS: LetterKind[] = [
  'confirm',
  'reset',
  'account-exists',
  'change-approve',
  'change-confirm',
]

const URL_WITH_QUERY = 'https://meridian.example/auth/x?token=t&callbackURL=y'

test('кожен лист кожною мовою має власну тему, посилання в тексті й у HTML і жодних зовнішніх ресурсів', () => {
  const subjects = new Set<string>()
  for (const locale of LETTER_LOCALES) {
    for (const kind of KINDS) {
      const { subject, text, html } = renderLetter(kind, locale, URL_WITH_QUERY)
      subjects.add(subject)
      assert.ok(text.includes(URL_WITH_QUERY))
      assert.ok(html.includes('token=t&amp;callbackURL=y'))
      assert.ok(html.includes(`<html lang="${locale}">`))
      assert.doesNotMatch(html, /<img|<link|<script|url\(|src=/i)
      assert.deepEqual(
        [...new Set(html.match(/https?:\/\/[^/"<]+/g))],
        ['https://meridian.example'],
      )
    }
  }
  assert.equal(subjects.size, LETTER_LOCALES.length * KINDS.length)
})

test('листи називають «Забули пароль?» так само, як кнопка на екрані входу цією мовою', () => {
  for (const locale of LETTER_LOCALES) {
    const dictionary = readFileSync(
      new URL(`../../web/src/lib/i18n/${locale}.ts`, import.meta.url),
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
  assert.ok(html.includes('href="https://a/&quot;&gt;&lt;b&gt;&amp;"'))
  assert.doesNotMatch(html, /<b>/)
})

test('мова листа — перша підтримувана з Accept-Language, інакше українська', () => {
  assert.equal(letterLocale('pl'), 'pl')
  assert.equal(letterLocale('fr-FR, de-DE;q=0.8, en;q=0.5'), 'de')
  assert.equal(letterLocale('fr'), 'uk')
  assert.equal(letterLocale(null), 'uk')
})
