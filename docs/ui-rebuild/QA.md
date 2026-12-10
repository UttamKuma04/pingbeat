# QA results

Against the checklists in [PLAN.md](PLAN.md) §10, run on the production build
(`npm run build` + `vite preview`) with headless Chrome.

Reproduce: `cd frontend && npm run build && npx vite preview --port 4317 --strictPort`,
then `npm run check:contrast` and `.\docs\ui-rebuild\screenshot.ps1`.

---

## 10.1 "Doesn't look AI-generated"

| | Check | Evidence |
|---|---|---|
| ✅ | No gradient blobs, glows, glassmorphism or purple/indigo | `slow-shift-emerald` / `slow-shift-amber` keyframes deleted; `.glass-card`'s `backdrop-blur-xl` replaced with a 1px border; the gradient-clipped headline spans on `/` and `/compare` removed. `grep -rn 'gradient-to\|backdrop-blur\|indigo-\|purple-[0-9]' src/pages` returns nothing outside the header's scrolled-state blur. |
| ⚠️ | ~~No radius above 12px~~; cards use 1px borders, not shadows | **Deliberately changed.** Cards are now 16px, matching the measured reference (which runs 32px on its largest surfaces). The scale still collapses `xl`/`2xl`/`3xl` onto that one value, so a stray `rounded-3xl` cannot reintroduce the bubble look. Buttons are pills. Cards gained `shadow-card` — wide, soft and downward, as measured — not the tight drop shadow the brief rules out. |
| ✅ | No Inter; Geist plus a mono font with a clear hierarchy | Self-hosted Geist Variable + Geist Mono Variable. Nine-step type scale (`display-xl` → `eyebrow`) in `tailwind.config.js`. |
| ✅ | Every major section shows real PingBEAT UI, not abstract art | Eight coded mocks. The only generated artwork is the resource-card marks, which are deterministic bar figures in the data palette. |
| ✅ | No 3-card "icon + Fast / Secure / Reliable" grids | The old 9-card capability grid is gone. The closest survivor is the three benefit rows in §S5, each with a specific sentence. |
| ✅ | Copy has numbers, protocols and real feature names | Every claim traces to `backend/monitoring/`. See DISCOVERY §2. |
| ✅ | Animations are purposeful | Five: the live status pulse, uptime bars filling once on entry, the response line drawing once, the menu/tab transitions, and the "Built on" marquee. `Reveal`'s universal fade-up is gone. The marquee is the one piece of decorative motion on the page — see the note below. |
| ✅ | Social proof is real or absent | Absent. The proof strip names the stack (verifiable from `docker-compose.yml`), not customers. |
| ✅ | Section rhythm varies | Hero → stack strip → tabs → three alternating rows → split comparison → architecture → resource grid → value band. Not one block repeated. |

## 10.2 Functional

| | Check | Evidence |
|---|---|---|
| ✅ | Every link and CTA goes somewhere real | All 12 routes return 200. `nav.js` contains no speculative destinations. |
| ✅ | 404 works; old URLs still resolve | `/does-not-exist` renders the 404 with `noindex, nofollow`. Every pre-existing route still resolves. |
| ✅ | The footer status dot handles API failure gracefully | Aborts after 4s; network error, 404 and abort all land on `unknown`, which renders as plain text, not a link. Paused monitors and monitors with `is_up: null` are excluded rather than counted as failures. |
| 🔧 | **Fixed during QA:** the five comparison pages were 404ing in production | Pre-existing, unrelated to the rebuild — see the note below. |

## 10.3 Cross-browser and device

| | Check | Evidence |
|---|---|---|
| ✅ | 360, 390, 768, 1024, 1280, 1440, 1920 | Captured. 360 and 768 verified in true-width iframes, because headless Chrome on Windows will not open a window narrower than its own minimum and silently lays the page out wider than the `--window-size` you ask for. A screenshot taken that way looks clipped even when the page is correct. |
| ✅ | Nothing scrolls horizontally except intended mock overflow | `documentElement.scrollWidth === 360` at 360px. The only overflowing subtree is the hero dashboard inside its `overflow-x-auto` frame, which is the intended behaviour from §S1. |
| ⚠️ | Chrome, Firefox, Safari, iOS Safari, Android Chrome | **Only Chrome was tested.** Firefox and Safari are not installed here and there is no device lab. The CSS is conservative (no `:has()`, no container queries, no subgrid), and `mask-image` carries its `-webkit-` prefix, but this is untested rather than verified. |

## 10.4 Performance, accessibility, SEO

| | Check | Result |
|---|---|---|
| ✅ | JS on the home page < 120 KB gzipped | **83.1 KB** (was 149.8 KB). Route-level code splitting; the homepage no longer carries the dashboard, APM views or SDK docs. The five inlined brand marks account for ~4.3 KB of that. |
| ✅ | Fonts < 100 KB total | **69 KB** of woff2 across three files, and the latin-ext file only downloads if a page needs it. |
| ✅ | Meaningful HTML without JavaScript | `curl / \| grep "<h1"` now returns the real headline. The built body was previously `<div id="root"></div>` and nothing else. |
| ✅ | AA contrast | 58 foreground/background pairs across both themes, gated by `npm run check:contrast` — including the cream ground, which is a second surface rather than a tint and so needs the same coverage as the dark one. |
| ✅ | Accessibility audit | 16/16 structural checks pass after the reference pass: one `h1`, no skipped heading levels, all four landmarks, skip link, tabs with roving tabindex and full ARIA, mega-menu triggers with `aria-expanded`, descriptive `aria-label` on every mock, no control without an accessible name, no focusable control inside an `aria-hidden` subtree, and each technology in the stack strip announced exactly once despite the duplicated marquee pass. |
| ✅ | Reduced motion | `prefers-reduced-motion: reduce` disables every animation and pins `.bar-rise`, `.line-draw` and `.settle` to their end states so nothing is left mid-transform. `.marquee-track` is stopped outright rather than run at 0.01ms, which would otherwise snap the track to -50% and hide the first half of the logos. The MonitorTable's live row-flip also checks the media query and does not start. Verified with `--force-prefers-reduced-motion`. |
| ⚠️ | Lighthouse ≥ 95 / 100 / ≥ 95 / 100 | **Not run.** Lighthouse is not installed and `npm i -g lighthouse` plus a scripted run was more dependency than this warranted without asking. The budgets it would measure (JS weight, font weight, contrast, landmarks, meta) are each verified above by other means, but the score itself is unverified. |
| ⚠️ | axe-core: 0 violations | **Not run** — same reason. The hand-written probe above covers the structural rules axe would check on these pages, but it is not axe. |

---

## A note on the reference pass

Sher asked for the reference's design system to be replicated directly, which
overrides §1.3 of the brief ("never mistakable for a New Relic page"). The
measured findings and exactly what was and was not adopted are in
[REFERENCE.md](REFERENCE.md).

Short version — **taken** (structure): cream ↔ near-black section alternation,
pill buttons, 16px card radius, notch tabs, the split toolkit card (mock left,
cream panel right, mono outcome tags, pill CTA), checkered divider stripes,
warm cream-at-alpha muted text instead of a cold grey, tighter display
line-height and heavier negative tracking.

**Not taken** (identity): `#1CE783`, Mona Sans, the commissioned illustrations,
the wordmark. The green is one token — `--brand-500` in `src/styles/tokens.css`
— so making it literal is a one-line change.

The data palette rule survives intact: nothing is tinted with `--down`, because
a red card on a page about uptime reads as an outage regardless of which
reference it came from.

---

## A note on card accents

Cards were all one surface with one grey tag, which read as a single block
repeated down the page. They now carry an accent — a tag colour, a corner
wash, a top hairline and a small generated figure.

The accent is **not** decorative. Each card takes the data colour its subject
already uses elsewhere in the product: SSL cards are violet because SSL series
are violet, APM cards are blue because latency series are blue, uptime cards
are green. So the variety is semantic, and the palette rule in §2.4 of the
brief ("data colors carry meaning") gets stronger rather than weaker.

**Nothing is ever tinted with `--down`.** A red card on a page about uptime
reads as an outage, whichever way it was meant. `check-contrast.mjs` asserts
the five accents clear 4.5:1 as tag text in both themes, and the card probe
asserts no card carries the down colour.

The entry stagger deliberately does **not** use IntersectionObserver. The
scroll-gated version could not be shown to fire (observers created at mount
never recomputed once the grid was scrolled to), and "the same fade-up
scroll-reveal on every element" is itself on the brief's list of tells — it is
what the old `Reveal` component did to four pages. Staggering on mount puts the
effect where it is actually seen: the first viewport on load, and the toolkit
cards each time you switch tabs, since switching remounts them. Cards further
down have finished before you reach them, which costs nothing and cannot
silently fail. Hover carries interaction the rest of the time, and needs no
JavaScript.

---

## A note on the "Built on" marquee

The plan (§3.4) bans auto-playing carousels and asks that motion confirm
something rather than decorate. A scrolling logo strip is decorative — it is
the one place on the page where that rule is relaxed, on request.

It is built so the cost is as low as that choice allows:

- **Pauses on hover and on focus-within**, so it never moves while someone is
  trying to read it.
- **Stopped entirely under `prefers-reduced-motion`**, not merely sped up.
- **Seamless.** The track holds two passes and translates exactly `-50%`.
  Spacing is each item's own right padding rather than a flex `gap` — with a
  gap, ten items carry only nine gaps, the track is not quite two periods wide,
  and the loop hitches half a gap once per cycle. Asserted in the probe:
  `2 × 1047px === 2093px`.
- **Announced once.** The duplicate pass is `aria-hidden`, so a screen reader
  hears five technologies, not ten.
- **Paced by item count** (`items.length × 7s`), so adding a mark lengthens the
  loop instead of speeding every mark up.

The marks themselves are single-path monochrome glyphs from simple-icons (CC0),
inlined in `src/data/stackMarks.js`. They are third-party trademarks used
descriptively to say what PingBEAT runs on — not customer logos, and not
recoloured into the brand palette. The visible name and role stay in
`src/data/copy/home.js` so copy remains editable without touching geometry.

---

## Two defects found during QA

**1. All five comparison pages were returning 404 in production.** Pre-existing;
not introduced by this rebuild. The route was

```jsx
<Route path="/compare/pingbeat-vs-:slug" element={<ComparePage />} />
```

React Router 6 only matches a dynamic segment that occupies an **entire** path
segment, so `matchPath('/compare/pingbeat-vs-:slug', '/compare/pingbeat-vs-uptimerobot')`
returns `null`. Every `/compare/pingbeat-vs-*` URL fell through to the catch-all
and rendered the 404 — including the five linked from the old footer and listed
in the sitemap. Fixed by taking the whole segment as the param and stripping the
`pingbeat-vs-` prefix inside `ComparePage`. **Published URLs are unchanged.**

Worth checking Search Console for these five URLs: they have been serving a
`noindex` 404 body under a 200 status.

**2. The light theme inherited the dark theme's focus ring** (`#34d399`,
1.92:1 on white), so keyboard focus was effectively invisible on public status
pages. Caught by `check-contrast.mjs` on its first run; the light theme now
defines its own ring.

---

## Known gaps

- **Firefox and Safari are untested** (10.3 above).
- **Lighthouse and axe-core were not run** (10.4 above).
- **`og-image.png` was not regenerated.** It is still the old light-theme card,
  so link previews will not match the new site. Regenerating it needs a design
  decision about what the card shows.
- **The repo still has no LICENSE file**, while `/compare/*` says "MIT licensed —
  fork and modify freely" and the home page JSON-LD asserts an MIT license. That
  copy is pre-existing and was only restyled, not written, here. It should be
  either backed by a `LICENSE` file or removed.
- **Full static pre-rendering** (`vike` / `react-snap`) is still the right move
  for `/compare/*`, which are pure SEO surface. The static shell closes the gap
  for `/` only.
