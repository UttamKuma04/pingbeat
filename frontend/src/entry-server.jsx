import React from 'react'
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom/server'
import { AppRoutes } from './App'
import { SITE, written } from './components/SeoHead'
import { COMPETITORS } from './data/competitors'
import { TOPICS } from './data/topics'

export { SITE }

// The public pages. Each one is written out as HTML and listed in the sitemap.
export const PAGES = [
  '/', '/about', '/apm/doc', '/compare', '/contact', '/privacy', '/cookies',
  ...Object.keys(TOPICS).map((slug) => `/${slug}`),
  ...Object.keys(COMPETITORS).map((slug) => `/compare/pingbeat-vs-${slug}`),
]

// Written out too, but they ask to be kept out of search.
export const UNLISTED = ['/login', '/register', '/forgot-password', '/unsubscribe']

const escape = (text) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

export function render(path) {
  written.tags = null
  const body = renderToString(<StaticRouter location={path}><AppRoutes /></StaticRouter>)
  if (!written.tags) throw new Error(`${path} has no SeoHead`)
  const head = written.tags.map(([tag, attributes, text]) => {
    const open = `<${[tag, ...Object.entries(attributes).map(([key, value]) => `${key}="${escape(value)}"`)].join(' ')}>`
    if (text === undefined || text === null) return open
    return `${open}${tag === 'script' ? text : escape(text)}</${tag}>`
  }).join('\n    ')
  return { head, body }
}
