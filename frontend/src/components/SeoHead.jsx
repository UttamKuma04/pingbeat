import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

export const SITE = 'https://www.pingbeat.in'
const TITLE = 'PingBEAT: free uptime monitoring, alerts and status pages'
const DESCRIPTION = 'PingBEAT checks your website and APIs around the clock, messages you when something breaks, and keeps a record of every outage. Free to use, or run your own copy.'
// Has to be a PNG or JPEG: LinkedIn, Facebook, X and Slack show no picture for an SVG.
const IMAGE = `${SITE}/og-image.png`
const IMAGE_ALT = 'PingBEAT: if your site misses a beat, you’ll hear about it.'

// Everything a page says about itself, as [tag, attributes, text].
export function headTags({ title = TITLE, description = DESCRIPTION, canonical, robots = 'index, follow', jsonLd }, pathname) {
  const hidden = robots.startsWith('noindex')
  const url = canonical || `${SITE}${pathname}`
  const name = (key, content) => ['meta', { name: key, content }]
  const property = (key, content) => ['meta', { property: key, content }]

  return [
    ['title', {}, title],
    name('description', description),
    name('robots', robots),
    // A page we keep out of search has no address to prefer.
    ...(hidden ? [] : [['link', { rel: 'canonical', href: url }], property('og:url', url)]),
    property('og:type', 'website'),
    property('og:title', title),
    property('og:description', description),
    property('og:image', IMAGE),
    property('og:image:width', '1200'),
    property('og:image:height', '630'),
    property('og:image:type', 'image/png'),
    property('og:image:alt', IMAGE_ALT),
    property('og:site_name', 'PingBEAT'),
    property('og:locale', 'en_US'),
    name('twitter:card', 'summary_large_image'),
    name('twitter:title', title),
    name('twitter:description', description),
    name('twitter:image', IMAGE),
    name('twitter:image:alt', IMAGE_ALT),
    ...(jsonLd ? [['script', { type: 'application/ld+json', id: 'page-data' }, JSON.stringify(jsonLd).replace(/</g, '\\u003c')]] : []),
  ].map(([tag, attributes, text]) => [tag, { ...attributes, 'data-head': '' }, text])
}

// While the build writes a page out there's no document, so it reads the tags from here.
export const written = { tags: null }

export default function SeoHead(props) {
  const { pathname } = useLocation()
  const tags = headTags(props, pathname)
  if (import.meta.env.SSR) written.tags = tags
  const key = JSON.stringify(tags)

  useEffect(() => {
    document.title = ''
    document.head.querySelectorAll('[data-head], title').forEach((old) => old.remove())
    JSON.parse(key).forEach(([tag, attributes, text]) => {
      const element = document.createElement(tag)
      Object.entries(attributes).forEach(([attribute, value]) => element.setAttribute(attribute, value))
      if (text) element.textContent = text
      document.head.appendChild(element)
    })
  }, [key])

  return null
}
