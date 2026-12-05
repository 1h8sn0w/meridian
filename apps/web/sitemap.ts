import type { Plugin } from 'vite'

export function sitemapXml(builtAt: Date): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>{{env \`APP_URL\` | html}}/</loc>
    <lastmod>${builtAt.toISOString().slice(0, 10)}</lastmod>
  </url>
</urlset>
`
}

export function sitemap(): Plugin {
  return {
    name: 'meridian-sitemap',
    apply: 'build',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: sitemapXml(new Date()),
      })
    },
  }
}
