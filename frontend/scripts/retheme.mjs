#!/usr/bin/env node
/*
 * One-shot codemod that moved AboutPage, ComparePage and CompareHubPage from
 * the old light slate palette onto the dark design tokens.
 *
 *   node scripts/retheme.mjs src/pages/AboutPage.jsx [...]
 *
 * Kept in the repo rather than run and deleted: if another page still on the
 * old palette needs converting, this is the mapping that was used, and it
 * documents which old class became which token.
 *
 * It only rewrites class names. Structural changes (swapping each page's
 * duplicated <nav> for <SiteHeader />) were done by hand.
 */

import { readFileSync, writeFileSync } from 'node:fs'

// Order matters: longer, more specific patterns first so that e.g.
// "border-slate-200" is not half-consumed by a "slate-200" rule.
const RULES = [
  // ── Surfaces ──────────────────────────────────────────────────────────
  [/\bbg-white\/90 backdrop-blur-xl\b/g, 'bg-surface-0/85 backdrop-blur-md'],
  [/\bbg-slate-50\b/g, 'bg-surface-1'],
  [/\bbg-white\b/g, 'bg-surface-2'],
  [/\bbg-slate-100\b/g, 'bg-surface-3'],
  [/\bbg-slate-900\b/g, 'bg-surface-0'],

  // ── Text ──────────────────────────────────────────────────────────────
  [/\btext-slate-9[0-9]0\b/g, 'text-ink-0'],
  [/\btext-slate-850\b/g, 'text-ink-0'],
  [/\btext-slate-8[0-9]0\b/g, 'text-ink-0'],
  [/\btext-slate-7[0-9]0\b/g, 'text-ink-1'],
  [/\btext-slate-6[0-9]0\b/g, 'text-ink-1'],
  [/\btext-slate-5[0-9]0\b/g, 'text-ink-2'],
  [/\btext-slate-4[0-9]0\b/g, 'text-ink-2'],
  [/\btext-slate-3[0-9]0\b/g, 'text-ink-3'],
  [/\btext-white\b/g, 'text-ink-0'],

  // ── Lines ─────────────────────────────────────────────────────────────
  [/\bborder-slate-(1[0-9]0|200|250)\b/g, 'border-line'],
  [/\bborder-slate-(300|350|400)\b/g, 'border-line-strong'],
  [/\bdivide-slate-[0-9]+\b/g, 'divide-line'],

  // ── Brand ─────────────────────────────────────────────────────────────
  // Emerald on dark needs the lighter step to stay above 4.5:1.
  [/\btext-emerald-(600|650|700|800)\b/g, 'text-brand-400'],
  [/\btext-emerald-(400|500)\b/g, 'text-brand-400'],
  [/\bbg-emerald-(50|100)\b/g, 'bg-brand-950/40'],
  [/\bborder-emerald-(100|200|250)\b/g, 'border-brand-600/40'],
  [/\bborder-emerald-(300|400)\b/g, 'border-brand-600'],
  [/\bbg-emerald-600 hover:bg-emerald-700\b/g, 'bg-brand-600 hover:bg-brand-500'],
  [/\bbg-emerald-600\b/g, 'bg-brand-600'],
  [/\bbg-emerald-500\b/g, 'bg-brand-500'],

  // ── Data colors ───────────────────────────────────────────────────────
  [/\btext-red-(500|600|650|700)\b/g, 'text-down'],
  [/\bbg-red-(50|100)\b/g, 'bg-down/10'],
  [/\bborder-red-(100|200|250)\b/g, 'border-down/40'],
  [/\btext-amber-(500|600|700)\b/g, 'text-degraded'],
  [/\bbg-amber-(50|100)\b/g, 'bg-degraded/10'],
  [/\bborder-amber-(100|200|250)\b/g, 'border-degraded/40'],

  // ── Shadows: the system has exactly one, for floating menus ───────────
  [/\s*\bshadow-(sm|md|lg|xl|2xl)\b/g, ''],
  [/\s*\bshadow-emerald-[0-9]+\/[0-9]+\b/g, ''],
  [/\s*\bhover:shadow-(sm|md|lg|xl)\b/g, ''],

  // ── Banned interaction flourishes ─────────────────────────────────────
  [/\s*\btransform hover:scale-\[1\.0[0-9]\]\b/g, ''],
  [/\s*\bhover:scale-\[1\.0[0-9]\]\b/g, ''],

  // ── Hover states that assumed a light ground ──────────────────────────
  [/\bhover:bg-slate-50\b/g, 'hover:bg-surface-3'],
  [/\bhover:bg-slate-100\b/g, 'hover:bg-surface-3'],
  [/\bhover:text-slate-900\b/g, 'hover:text-ink-0'],
  [/\bhover:text-emerald-(600|700)\b/g, 'hover:text-brand-500'],
  [/\bhover:border-slate-(300|400)\b/g, 'hover:border-line-strong'],
]

let changedFiles = 0

for (const file of process.argv.slice(2)) {
  const before = readFileSync(file, 'utf8')
  let after = before
  for (const [pattern, replacement] of RULES) after = after.replace(pattern, replacement)

  if (after !== before) {
    writeFileSync(file, after)
    changedFiles++
    const touched = before.split('\n').filter((line, i) => line !== after.split('\n')[i]).length
    console.log(`  ${file}: ${touched} lines`)
  } else {
    console.log(`  ${file}: unchanged`)
  }
}

console.log(`\n  ${changedFiles} file(s) rewritten`)
