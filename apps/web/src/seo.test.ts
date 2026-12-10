import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { sitemapXml } from '../sitemap.ts'

const robots = readFileSync(
  new URL('../public/robots.txt', import.meta.url),
  'utf8',
)
const caddyfile = readFileSync(
  new URL('../../../infra/caddy/Caddyfile', import.meta.url),
  'utf8',
)

const appPaths = readdirSync(new URL('./routes', import.meta.url))
  .filter((file) => file.endsWith('.tsx') && !file.startsWith('__'))
  .map((file) => file.replace(/\.tsx$/, ''))
  .map((name) =>
    name === 'index'
      ? '/'
      : '/' + name.split('.')[0] + (name.includes('.') ? '/' : ''),
  )

const [indexed, closed] = robots.split('{{else -}}')

test('robots.txt без SEARCH_INDEXING=true закриває весь сайт', () => {
  assert.match(
    robots,
    /^User-agent: \*\n\{\{if eq \(env `SEARCH_INDEXING`\) `true` -\}\}\n/,
  )
  assert.equal(closed.trim(), 'Disallow: /\n{{end -}}')
})

test('robots.txt з індексацією закриває службові шляхи й кожен маршрут, крім публічної сторінки', () => {
  const disallowed = [...indexed.matchAll(/^Disallow: (\S+)$/gm)].map(
    (m) => m[1],
  )
  for (const path of ['/auth/', '/rest/', '/sync/']) {
    assert.ok(disallowed.includes(path), path)
  }
  for (const path of appPaths.filter((route) => route !== '/')) {
    assert.ok(disallowed.includes(path), path)
  }
  assert.ok(!disallowed.includes('/'))
  assert.match(indexed, /^Sitemap: \{\{env `APP_URL`\}\}\/sitemap\.xml$/m)
})

test('Caddy віддає 200 лише на маршрути застосунку, решта адрес без файлу — 404', () => {
  const known = /@unknown \{\n\s+not path ([^\n]+)\n\s+not file\n/.exec(
    caddyfile,
  )?.[1]
  assert.ok(known)
  const listed = known.split(' ').map((path) => path.replace(/\*$/, ''))
  assert.deepEqual(
    listed
      .filter((path) => !['/auth/', '/rest/', '/sync/'].includes(path))
      .sort(),
    [...appPaths].sort(),
  )
  assert.match(
    caddyfile,
    /handle @unknown \{[^}]*file_server \{\s+status 404\s+\}/,
  )
})

test('Caddy проганяє шаблоном robots.txt і sitemap.xml', () => {
  assert.match(
    caddyfile,
    /@templated path \/env\.js \/robots\.txt \/sitemap\.xml\n/,
  )
})

test('sitemap.xml: одна публічна сторінка з APP_URL і датою збірки', () => {
  const xml = sitemapXml(new Date('2026-12-05T23:30:00Z'))
  assert.match(
    xml,
    /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/,
  )
  assert.deepEqual(
    [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]),
    ['{{env `APP_URL` | html}}/'],
  )
  assert.match(xml, /<lastmod>2026-12-05<\/lastmod>/)
})
