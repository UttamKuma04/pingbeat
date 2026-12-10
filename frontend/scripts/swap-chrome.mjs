#!/usr/bin/env node
/*
 * Second half of the retheme: replace each marketing page's hand-rolled,
 * copy-pasted <nav> and <footer> with the shared SiteHeader / SiteFooter.
 *
 *   node scripts/swap-chrome.mjs src/pages/AboutPage.jsx [...]
 *
 * Three pages each carried their own near-identical sticky nav and a
 * different, thinner footer. Nav links now come from src/data/nav.js, so a
 * link is added once instead of four times.
 *
 * Deliberately conservative: it only fires on a top-level `<nav ...>…</nav>`
 * that carries role="navigation" (the page chrome — not the inline
 * breadcrumb nav inside ComparePage) and on a top-level `<footer>…</footer>`.
 * Anything it cannot match unambiguously it reports and leaves alone.
 */

import { readFileSync, writeFileSync } from 'node:fs'

/** Find the matching close tag for the element opening at `from`. */
function matchTag(source, tag, from) {
  const open = new RegExp(`<${tag}[\\s>]`, 'g')
  const close = new RegExp(`</${tag}>`, 'g')
  let depth = 0
  let cursor = from

  while (cursor < source.length) {
    open.lastIndex = cursor
    close.lastIndex = cursor
    const nextOpen = open.exec(source)
    const nextClose = close.exec(source)
    if (!nextClose) return -1

    if (nextOpen && nextOpen.index < nextClose.index) {
      depth++
      cursor = nextOpen.index + 1
    } else {
      depth--
      if (depth === 0) return nextClose.index + `</${tag}>`.length
      cursor = nextClose.index + 1
    }
  }
  return -1
}

for (const file of process.argv.slice(2)) {
  let source = readFileSync(file, 'utf8')
  const report = []

  // ── nav ──────────────────────────────────────────────────────────────
  const navStart = source.search(/<nav[^>]*role="navigation"/)
  if (navStart === -1) {
    report.push('no page nav found')
  } else {
    const navEnd = matchTag(source, 'nav', navStart)
    if (navEnd === -1) {
      report.push('nav close tag not found')
    } else {
      source = source.slice(0, navStart) + '<SiteHeader />' + source.slice(navEnd)
      report.push('nav → <SiteHeader />')
    }
  }

  // ── footer ───────────────────────────────────────────────────────────
  const footStart = source.search(/<footer[\s>]/)
  if (footStart === -1) {
    report.push('no footer found')
  } else {
    const footEnd = matchTag(source, 'footer', footStart)
    if (footEnd === -1) {
      report.push('footer close tag not found')
    } else {
      source = source.slice(0, footStart) + '<SiteFooter />' + source.slice(footEnd)
      report.push('footer → <SiteFooter />')
    }
  }

  // ── imports ──────────────────────────────────────────────────────────
  if (!source.includes("marketing/SiteHeader")) {
    source = source.replace(
      /^(import .*\n)/m,
      "$1import SiteHeader from '../components/marketing/SiteHeader'\nimport SiteFooter from '../components/marketing/SiteFooter'\n"
    )
  }

  writeFileSync(file, source)
  console.log(`  ${file}: ${report.join(', ')}`)
}
