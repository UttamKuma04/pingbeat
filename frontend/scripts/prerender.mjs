// Runs after the build. Writes each public page out as HTML, so search engines, link previews and
// slow phones get the words straight away, then writes robots.txt and the sitemap to match.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

// Nobody is signed in while the site is being built.
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => null }, configurable: true })
const { PAGES, SITE, UNLISTED, render } = await import('../node_modules/.cache/ssr/entry-server.js')

const out = new URL('../dist/', import.meta.url)
const template = readFileSync(new URL('index.html', out), 'utf8')
const HEAD = /<!--page-head-->[\s\S]*?<!--\/page-head-->/
const ROOT = '<div id="root"></div>'
if (!HEAD.test(template) || !template.includes(ROOT)) throw new Error('index.html has lost its markers')

function write(file, { head, body = '' }) {
  const target = new URL(file, out)
  mkdirSync(new URL('.', target), { recursive: true })
  writeFileSync(target, template.replace(HEAD, () => head).replace(ROOT, () => `<div id="root">${body}</div>`))
}

for (const path of [...PAGES, ...UNLISTED]) write(path === '/' ? 'index.html' : `${path.slice(1)}/index.html`, render(path))
write('404.html', render('/404'))

// Pages that are only drawn in the browser. vercel.json says which addresses get which.
write('app.html', { head: '<title data-head>PingBEAT</title>\n    <meta name="robots" content="noindex" data-head>' })
write('status.html', { head: '<title data-head>Status page | PingBEAT</title>' })

writeFileSync(new URL('robots.txt', out), `User-agent: *
Disallow: /dashboard
Disallow: /monitors/
Disallow: /analytics
Disallow: /apm$
Disallow: /incidents
Disallow: /logs
Disallow: /settings
Disallow: /status-pages

Sitemap: ${SITE}/sitemap.xml
`)
writeFileSync(new URL('sitemap.xml', out), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PAGES.map((path) => `  <url><loc>${SITE}${path}</loc></url>`).join('\n')}
</urlset>
`)
console.log(`Wrote ${PAGES.length + UNLISTED.length} pages, 404.html, robots.txt and sitemap.xml`)
