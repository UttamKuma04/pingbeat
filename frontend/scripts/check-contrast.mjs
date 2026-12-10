#!/usr/bin/env node
/*
 * WCAG AA contrast gate for the design tokens.
 *
 *   node scripts/check-contrast.mjs
 *
 * Parses src/styles/tokens.css so the pairs below are checked against the
 * colors that actually ship, not a copy of them that can drift. Exits non-zero
 * on any failure, so it can go in CI.
 *
 * Thresholds (WCAG 2.1): 4.5:1 for body text, 3:1 for large text (>=24px, or
 * >=18.66px bold) and for non-text UI such as status dots and chart series.
 */

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const css = readFileSync(join(here, '..', 'src', 'styles', 'tokens.css'), 'utf8')

/** Pull `--name: #rrggbb;` pairs out of one `selector { ... }` block. */
function readBlock(selector) {
  const start = css.indexOf(selector)
  if (start === -1) throw new Error(`block not found: ${selector}`)
  const open = css.indexOf('{', start)
  const close = css.indexOf('}', open)
  const out = {}
  for (const [, name, hex] of css
    .slice(open, close)
    .matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})/g)) {
    out[name] = hex
  }
  return out
}

const dark = readBlock(':root {')
const light = { ...dark, ...readBlock('.theme-light {') }

const srgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)

// WCAG relative luminance.
const luminance = (hex) =>
  srgb(hex)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((acc, c, i) => acc + c * [0.2126, 0.7152, 0.0722][i], 0)

function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

// [foreground token, background token, minimum, what it is]
const PAIRS = [
  ['fg-0', 'bg-0', 4.5, 'heading on page'],
  ['fg-0', 'bg-1', 4.5, 'heading on alt section'],
  ['fg-0', 'bg-2', 4.5, 'heading on card'],
  ['fg-1', 'bg-0', 4.5, 'body on page'],
  ['fg-1', 'bg-1', 4.5, 'body on alt section'],
  ['fg-1', 'bg-2', 4.5, 'body on card'],
  ['fg-2', 'bg-0', 4.5, 'muted on page'],
  ['fg-2', 'bg-1', 4.5, 'muted on alt section'],
  ['fg-2', 'bg-2', 4.5, 'muted on card'],
  ['fg-3', 'bg-0', 3.0, 'axis label on page (non-text UI)'],
  ['fg-3', 'bg-2', 3.0, 'axis label on card (non-text UI)'],

  ['brand-400', 'bg-0', 4.5, 'link on page'],
  ['brand-400', 'bg-1', 4.5, 'link on alt section'],
  ['brand-400', 'bg-2', 4.5, 'link on card'],

  // Status text is always paired with a word or glyph, never color alone, but
  // it still has to be readable at body size.
  ['up', 'bg-2', 4.5, 'up text on card'],
  ['degraded', 'bg-2', 4.5, 'degraded text on card'],
  ['down', 'bg-2', 4.5, 'down text on card'],
  ['ssl', 'bg-2', 4.5, 'ssl series label on card'],

  // Card accent tags. These are real text (REDUCE MTTR, PREVENT OUTAGES) in
  // the accent colour, sitting on an 8% wash of the same colour over bg-2 —
  // visually indistinguishable from bg-2, so bg-2 is the honest comparison.
  // `info` appears twice on purpose: 3:1 is enough for the chart stroke, but
  // once it labels a card it has to clear 4.5:1 like any other text.
  ['brand-400', 'bg-2', 4.5, 'accent tag — brand'],
  ['up', 'bg-2', 4.5, 'accent tag — uptime'],
  ['info', 'bg-2', 4.5, 'accent tag — APM'],
  ['ssl', 'bg-2', 4.5, 'accent tag — SSL'],
  ['degraded', 'bg-2', 4.5, 'accent tag — incidents'],

  // Chart strokes and status dots: non-text, 3:1.
  ['info', 'bg-2', 3.0, 'APM series stroke (non-text)'],
  ['info', 'bg-0', 3.0, 'APM series stroke on page (non-text)'],
  ['border-strong', 'bg-0', 1.2, 'hairline visibility (informational)'],

  ['ring', 'bg-0', 3.0, 'focus ring on page'],
  ['ring', 'bg-2', 3.0, 'focus ring on card'],

  // Cream is a second ground, not a tint, so it needs the same coverage as
  // the dark one: whole sections and the right half of every toolkit card
  // sit on it.
  ['on-cream', 'cream', 4.5, 'heading on cream'],
  ['on-cream-2', 'cream', 4.5, 'body on cream'],
  ['on-cream', 'cream-2', 4.5, 'heading on cream pressed'],
  ['on-cream-2', 'cream-2', 4.5, 'body on cream pressed'],
  ['cream', 'on-cream', 4.5, 'label on the dark pill over cream'],
]

// The primary button is emerald fill with near-black text, so it is checked
// against its own fill rather than any surface token.
const BUTTON_TEXT = '#04130d'

let failed = 0

for (const [label, theme] of [
  ['dark', dark],
  ['light', light],
]) {
  console.log(`\n  ${label} theme`)
  console.log('  ' + '─'.repeat(62))

  const checks = [
    ...PAIRS.map(([fg, bg, min, what]) => [theme[fg], theme[bg], min, `${fg} on ${bg}`, what]),
    [BUTTON_TEXT, theme['brand-600'], 4.5, 'button label on brand-600', 'primary CTA'],
  ]

  for (const [fg, bg, min, name, what] of checks) {
    if (!fg || !bg) {
      console.log(`  ?  ${name.padEnd(30)} — token missing`)
      failed++
      continue
    }
    const r = ratio(fg, bg)
    const ok = r >= min
    if (!ok) failed++
    console.log(
      `  ${ok ? '✓' : '✗'}  ${name.padEnd(30)} ${r.toFixed(2).padStart(6)}:1  (min ${min})  ${what}`
    )
  }
}

console.log('')
if (failed) {
  console.error(`  ${failed} contrast check(s) failed\n`)
  process.exit(1)
}
console.log('  all contrast checks pass\n')
