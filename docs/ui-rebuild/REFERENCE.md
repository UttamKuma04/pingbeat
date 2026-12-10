# Reference extraction — newrelic.com

Measured, not eyeballed. `frontend/scripts/extract-reference.mjs` drives the
locally installed Chrome through Playwright, scrolls the page to settle lazy
sections, and reads **computed styles** out of the live DOM.

```
cd frontend && node scripts/extract-reference.mjs https://newrelic.com/ ../docs/ui-rebuild/reference
```

Raw output: [reference/extract.json](reference/extract.json) · screenshots:
`reference/reference-top.png`, `reference/reference-full.png` (1440×7552).

> **Scope note.** §1.3 of [PLAN.md](PLAN.md) says to borrow the layout and
> density patterns and *not* the brand colours, wordmark or illustrations —
> "the result should never be mistakable for a New Relic page." Sher asked to
> go further and replicate the design system directly. What that changed, and
> what it deliberately did not, is in [§5](#5-what-was-adopted) below.

---

## 1. What the extractor found

433 custom properties, of which **271 are New Relic's** — the other 162 belong
to the Osano cookie widget and a legacy Drupal theme, and were filtered out.
Two token systems are live at once: an older Drupal one (`--font-size-h1`,
`--button-bg-color`) and the current marketing one, which is what actually
renders.

## 2. Colour

Values below are from computed styles on rendered elements, so they are what
ships rather than what is declared.

| Role | Value | Notes |
|---|---|---|
| Page background (dark) | `#080F11` | 35 elements. Near-black with a green cast. |
| Surface (dark) | `#141A20`, `#151B20` | Raised panels |
| **Cream** | `#F1F0E4` | Whole sections, and the right half of toolkit cards |
| Cream at 5% | `rgba(241,240,228,0.05)` | Subtle fills on dark |
| **Signature green** | `#1CE783` | Every primary CTA |
| Text on cream/green | `#080F11` | Near-black, never pure black |
| Muted text on dark | `rgba(229,228,216,0.67)` | Cream at 67%, **not** grey |
| Hairline on dark | `rgba(255,255,255,0.08)` | Card borders |
| Grey ramp | `#232429 → #f3f4f9` | 11 steps, legacy system |
| Blue (links, legacy) | `#003ecc` | "absolutezero" |

The muted-text choice is worth noting: body copy on dark is **cream at 67%
alpha**, not a grey from a neutral ramp. That is why the dark sections read
warm rather than clinical.

## 3. Type

| Token | Size | Line-height | Tracking | Weight |
|---|---|---|---|---|
| `hero-xl` / `hero-l` | 3.75rem | **3rem** | −0.109rem | **864** |
| `subhead-xl` | 2.75rem | 3rem | −0.156rem | 650 |
| `subhead-l/m/s` | 1.625rem | 1.75rem | −0.094rem | 650 |

- `--font-hero`: **Mona Sans** · `--font-sans`: **Inter** · `--font-mono`: **Geist Mono**
- Line-height on the hero is **0.8** (3rem on 3.75rem) with heavy negative
  tracking — that tight, stacked, condensed look is most of the brand.
- Weights are variable-font values (864, 650), not 700/600.

## 4. Shape, motion, components

| Property | Value |
|---|---|
| Radii in use | **32px ×28**, 36px ×14, 16px ×7, 4px ×12, 9999px ×7 |
| Card | `#080F11`, radius **16px**, `1px solid rgba(255,255,255,0.08)`, padding 16px |
| Primary button | bg `#1CE783`, fg `#080F11`, radius **36px** (pill), padding 31px, weight 500 |
| Secondary button | `rgba(8,15,17,0.08)` on cream, same pill |
| Shadow | `0 24px 24px -16px rgba(29,37,44,0.16)`, `0 40px 64px 64px rgba(29,37,44,0.5)` |
| Motion | `--animation-duration .175s ease-in-out`; `--transition: all .2s ease-out` |
| Spacing | 0.5 / 0.75 / 1 / 1.5 / 3rem |

Structural patterns visible in the screenshots:

1. **Split hero** — cream left half, dark gradient right half carrying a
   carousel of product cards. The split is a hard vertical edge, not a gradient.
2. **Notch tabs** — the active tab is a dark pill with rounded top corners
   sitting proud of a lighter tab bar, so it reads as a folder tab.
3. **Split toolkit card** — product screenshot on the left, **cream panel** on
   the right holding: big title, a row of bordered mono uppercase outcome tags
   (`PROTECT REVENUE`, `REDUCE MTTR`), a bold lead-in sentence, and a
   full-width pill CTA. A circular progress ring in the corner counts down the
   carousel autoplay.
4. **Circular carousel arrows** — cream circles, 9999px, at the card's edges.
5. **Checkered divider stripes** — a band of hard-edged colour blocks marking
   the seam between two sections.
6. **Eyebrows** — mono uppercase with a small filled square bullet.
7. **Logo wall** with vertical hairline dividers and mono category labels.

---

## 5. What was adopted

**Taken, because it is structure rather than identity:**

- Cream ↔ near-black section alternation, including the cream panel inside cards
- Pill buttons and pill CTAs
- 16px card radius (the brief's 12px cap is lifted for cards specifically)
- Notch tabs
- The split toolkit card: mock left, cream panel right, tags, pill CTA
- Checkered divider stripes between sections
- Circular carousel controls with an autoplay progress ring
- Muted text as warm cream-at-alpha rather than a cold grey
- Tighter display line-height and heavier negative tracking

**Not taken:**

- **`#1CE783`.** PingBEAT keeps its emerald. This is one token
  (`--brand-500` in `src/styles/tokens.css`) — set it to `#1CE783` and the
  whole site follows, if that is what you want.
- **Mona Sans.** The hero face is a large part of what makes a New Relic page
  recognisable on sight. PingBEAT stays on Geist.
- **The illustrated artwork.** The brief bans stock and generated imagery, and
  those illustrations are New Relic's own commissioned assets.
- **The wordmark, product screenshots and copy.**

The red data colour is still never used decoratively — on a monitoring product
a red card reads as an outage regardless of which reference it came from.
