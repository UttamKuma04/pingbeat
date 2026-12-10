#!/usr/bin/env node
/*
 * Design-system extraction for the reference site.
 *
 *   node scripts/extract-reference.mjs [url] [outDir]
 *
 * Drives the locally installed Chrome (channel: 'chrome') rather than
 * downloading Playwright's own browser bundle.
 *
 * Reads computed styles out of the live page — tokens, card anatomy, type
 * scale, spacing, radii, shadows and hover deltas — so design decisions are
 * made against measured values rather than a screenshot and a guess.
 *
 * Research only. What gets adopted from the output is a separate decision;
 * see docs/ui-rebuild/REFERENCE.md.
 */

import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const URL_ = process.argv[2] || 'https://newrelic.com/'
const OUT = process.argv[3] || 'docs/ui-rebuild/reference'

mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })

console.log(`→ ${URL_}`)
await page.goto(URL_, { waitUntil: 'networkidle', timeout: 90_000 })
// Let lazy sections and any entry animations settle.
await page.evaluate(async () => {
  for (let y = 0; y < document.body.scrollHeight; y += 700) {
    window.scrollTo(0, y)
    await new Promise((r) => setTimeout(r, 120))
  }
  window.scrollTo(0, 0)
})
await page.waitForTimeout(2500)

const data = await page.evaluate(() => {
  const css = (el, ...props) => {
    const s = getComputedStyle(el)
    return Object.fromEntries(props.map((p) => [p, s.getPropertyValue(p)]))
  }
  const tally = (arr) => {
    const m = new Map()
    for (const v of arr) m.set(v, (m.get(v) || 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }
  const visible = (el) => {
    const r = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    return r.width > 40 && r.height > 40 && s.display !== 'none' && s.visibility !== 'hidden'
  }

  /* ── Declared custom properties on :root ───────────────────────────── */
  const tokens = {}
  for (const sheet of document.styleSheets) {
    let rules
    try {
      rules = sheet.cssRules
    } catch {
      continue // cross-origin stylesheet
    }
    for (const rule of rules) {
      if (!rule.style || !rule.selectorText) continue
      if (!/^(:root|html|body)\b/.test(rule.selectorText)) continue
      for (const prop of rule.style) {
        if (prop.startsWith('--')) tokens[prop] = rule.style.getPropertyValue(prop).trim()
      }
    }
  }

  /* ── Card-like elements: a bordered or filled box holding a heading ── */
  const all = [...document.querySelectorAll('div,article,section,li,a')].filter(visible)
  const cards = all
    .filter((el) => {
      const s = getComputedStyle(el)
      const hasEdge =
        parseFloat(s.borderTopWidth) > 0 ||
        s.boxShadow !== 'none' ||
        (s.backgroundColor !== 'rgba(0, 0, 0, 0)' && parseFloat(s.borderRadius) > 2)
      const r = el.getBoundingClientRect()
      return (
        hasEdge &&
        r.width < 760 &&
        r.height < 900 &&
        el.querySelector('h2,h3,h4,h5') &&
        el.querySelectorAll('h2,h3,h4,h5').length <= 2
      )
    })
    .slice(0, 60)

  const cardStyles = cards.map((el) => {
    const s = getComputedStyle(el)
    const heading = el.querySelector('h2,h3,h4,h5')
    const para = el.querySelector('p')
    const img = el.querySelector('img,svg,picture')
    return {
      tag: el.tagName.toLowerCase(),
      cls: (el.className || '').toString().slice(0, 90),
      w: Math.round(el.getBoundingClientRect().width),
      h: Math.round(el.getBoundingClientRect().height),
      bg: s.backgroundColor,
      bgImage: s.backgroundImage === 'none' ? null : s.backgroundImage.slice(0, 180),
      border: `${s.borderTopWidth} ${s.borderTopStyle} ${s.borderTopColor}`,
      radius: s.borderRadius,
      shadow: s.boxShadow === 'none' ? null : s.boxShadow,
      padding: s.padding,
      transition: s.transition === 'all 0s ease 0s' ? null : s.transition.slice(0, 160),
      color: s.color,
      headingSize: heading ? getComputedStyle(heading).fontSize : null,
      headingWeight: heading ? getComputedStyle(heading).fontWeight : null,
      headingColor: heading ? getComputedStyle(heading).color : null,
      bodySize: para ? getComputedStyle(para).fontSize : null,
      bodyColor: para ? getComputedStyle(para).color : null,
      hasMedia: !!img,
    }
  })

  /* ── Page-wide type, colour and spacing census ─────────────────────── */
  const text = all.filter((el) => el.children.length === 0 && el.textContent.trim())
  const fonts = tally(text.map((el) => getComputedStyle(el).fontFamily.split(',')[0].replace(/"/g, '')))
  const sizes = tally(text.map((el) => getComputedStyle(el).fontSize))
  const weights = tally(text.map((el) => getComputedStyle(el).fontWeight))
  const colors = tally(text.map((el) => getComputedStyle(el).color))
  const backgrounds = tally(
    all.map((el) => getComputedStyle(el).backgroundColor).filter((c) => c !== 'rgba(0, 0, 0, 0)')
  )
  const radii = tally(
    all.map((el) => getComputedStyle(el).borderRadius).filter((r) => r !== '0px')
  )
  const shadows = tally(all.map((el) => getComputedStyle(el).boxShadow).filter((s) => s !== 'none'))
  const gradients = tally(
    all
      .map((el) => getComputedStyle(el).backgroundImage)
      .filter((b) => b.includes('gradient'))
      .map((b) => b.slice(0, 120))
  )

  /* ── Buttons ───────────────────────────────────────────────────────── */
  const buttons = [...document.querySelectorAll('a[class*=button],button,a[class*=btn],[class*=cta]')]
    .filter(visible)
    .slice(0, 14)
    .map((el) => ({
      text: el.textContent.trim().slice(0, 32),
      ...css(el, 'background-color', 'color', 'border-radius', 'padding', 'font-size', 'font-weight', 'border', 'transition'),
    }))

  /* ── Sections ──────────────────────────────────────────────────────── */
  const sections = [...document.querySelectorAll('section')]
    .filter(visible)
    .slice(0, 14)
    .map((el) => {
      const h = el.querySelector('h1,h2,h3')
      return {
        heading: h ? h.textContent.trim().slice(0, 56) : null,
        bg: getComputedStyle(el).backgroundColor,
        padding: getComputedStyle(el).padding,
        height: Math.round(el.getBoundingClientRect().height),
      }
    })

  return {
    url: location.href,
    title: document.title,
    tokenCount: Object.keys(tokens).length,
    tokens,
    cardCount: cards.length,
    cardStyles,
    census: { fonts, sizes: sizes.slice(0, 16), weights, colors: colors.slice(0, 16), backgrounds: backgrounds.slice(0, 16), radii: radii.slice(0, 12), shadows: shadows.slice(0, 8), gradients: gradients.slice(0, 8) },
    buttons,
    sections,
  }
})

/* ── Hover deltas: what actually changes when you point at a card ───── */
const hoverDeltas = []
const cardHandles = await page.$$('a[class*=card], div[class*=card], li[class*=card], article')
for (const handle of cardHandles.slice(0, 8)) {
  try {
    if (!(await handle.isVisible())) continue
    const before = await handle.evaluate((el) => {
      const s = getComputedStyle(el)
      return { bg: s.backgroundColor, border: s.borderTopColor, shadow: s.boxShadow, transform: s.transform }
    })
    await handle.hover({ timeout: 2500 })
    await page.waitForTimeout(450)
    const after = await handle.evaluate((el) => {
      const s = getComputedStyle(el)
      return { bg: s.backgroundColor, border: s.borderTopColor, shadow: s.boxShadow, transform: s.transform }
    })
    const changed = Object.keys(before).filter((k) => before[k] !== after[k])
    if (changed.length) hoverDeltas.push({ changed, before, after })
  } catch {
    /* element detached or not hoverable; skip */
  }
}

const result = { ...(await Promise.resolve(data)), hoverDeltas }
writeFileSync(join(OUT, 'extract.json'), JSON.stringify(result, null, 2))

await page.screenshot({ path: join(OUT, 'reference-full.png'), fullPage: true })
await page.setViewportSize({ width: 1440, height: 1000 })
await page.screenshot({ path: join(OUT, 'reference-top.png') })

console.log(`  tokens           ${result.tokenCount}`)
console.log(`  card-like nodes  ${result.cardCount}`)
console.log(`  hover deltas     ${hoverDeltas.length}`)
console.log(`→ ${OUT}/extract.json`)

await browser.close()
