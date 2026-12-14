import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { LOCALES } from './lib/i18n/locale.ts'

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')

test('index.html без вбудованих скриптів і стилів: їх заборонила б CSP', () => {
  assert.doesNotMatch(
    html,
    /<script(?![^>]*\ssrc=)(?![^>]*type="application\/ld\+json")[^>]*>/,
  )
  assert.doesNotMatch(html, /<style|\sstyle=/)
})

test('публічний конфіг вантажиться раніше за застосунок', () => {
  const env = html.indexOf('src="/env.js"')
  assert.ok(env !== -1)
  assert.ok(env < html.indexOf('src="/src/main.tsx"'))
})

const APP_URL = '{{env `APP_URL` | html}}'
const IF_INDEXING = '{{if eq (env `SEARCH_INDEXING`) `true`}}'

const metaContent = (attr: 'name' | 'property', key: string) =>
  new RegExp(`<meta\\s+${attr}="${key}"\\s+content="([^"]*)"`).exec(
    html.replace(/\s+/g, ' '),
  )?.[1]

test('прев’ю посилання: Open Graph і Twitter на місці, адреси абсолютні з APP_URL', () => {
  for (const key of [
    'og:type',
    'og:site_name',
    'og:title',
    'og:description',
    'og:image:width',
    'og:image:height',
    'og:image:alt',
    'og:locale',
  ]) {
    assert.ok(metaContent('property', key), key)
  }
  for (const key of ['description', 'twitter:title', 'twitter:description']) {
    assert.ok(metaContent('name', key), key)
  }
  assert.equal(metaContent('name', 'twitter:card'), 'summary_large_image')
  assert.equal(metaContent('property', 'og:url'), APP_URL + '/')
  assert.equal(metaContent('property', 'og:image'), APP_URL + '/og-image.png')
  assert.equal(metaContent('name', 'twitter:image'), APP_URL + '/og-image.png')
})

test('<title> той самий, що og:title і twitter:title: його пошук показує у видачі', () => {
  const title = /<title>([^<]*)<\/title>/.exec(html)?.[1]
  assert.equal(title, metaContent('property', 'og:title'))
  assert.equal(title, metaContent('name', 'twitter:title'))
  assert.notEqual(title, 'Meridian')
})

test('у index.html немає інших виразів шаблону, ніж APP_URL і перемикач індексації', () => {
  const expressions = html.match(/\{\{[^}]*\}\}/g) ?? []
  assert.deepEqual(
    [...new Set(expressions)].sort(),
    [APP_URL, IF_INDEXING, '{{else}}', '{{end}}'].sort(),
  )
})

test('без SEARCH_INDEXING=true оболонка закрита від індексації, canonical — абсолютний', () => {
  assert.equal(
    metaContent('name', 'robots'),
    IF_INDEXING + 'index, follow{{else}}noindex{{end}}',
  )
  assert.ok(
    html
      .replace(/\s+/g, ' ')
      .includes(`<link rel="canonical" href="${APP_URL}/" />`),
  )
})

test('JSON-LD WebApplication: валідний JSON із назвою, описом, категорією, мовами застосунку й безкоштовною пропозицією', () => {
  const block =
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1]
  assert.ok(block)
  const data = JSON.parse(block)
  assert.equal(data['@context'], 'https://schema.org')
  assert.equal(data['@type'], 'WebApplication')
  assert.equal(data.name, 'Meridian')
  assert.equal(data.description, metaContent('name', 'description'))
  assert.equal(data.url, APP_URL + '/')
  assert.ok(data.applicationCategory)
  assert.deepEqual(data.inLanguage, [...LOCALES])
  assert.match(html, new RegExp(`<html lang="${LOCALES[0]}">`))
  assert.equal(data.offers.price, '0')
})

test('картка прев’ю — PNG 1200×630, менше 300 КБ', () => {
  const png = readFileSync(new URL('../public/og-image.png', import.meta.url))
  assert.equal(png.subarray(1, 4).toString('latin1'), 'PNG')
  assert.equal(
    png.readUInt32BE(16),
    Number(metaContent('property', 'og:image:width')),
  )
  assert.equal(
    png.readUInt32BE(20),
    Number(metaContent('property', 'og:image:height')),
  )
  assert.ok(png.length < 300 * 1024, String(png.length))
})
