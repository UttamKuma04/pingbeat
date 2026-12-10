# PingBEAT UI Rebuild: Implementation Plan

> **Audience:** Claude (Claude Code) working in the PingBEAT repository.
> **Goal:** Replace the current landing page and marketing UI of **pingbeat.in** with a dense, product-led, enterprise-observability look in the spirit of New Relic. Then roll the same design system into the app (auth, dashboard, public status pages).
> **Owner:** Sher. Items marked **[VERIFY]** need the owner's confirmation before shipping. Never invent an answer for them.

---

## 0. How to use this document

1. Read the whole file once before writing any code.
2. Do **Phase 0 (Discovery)** first and write the findings to `docs/ui-rebuild/DISCOVERY.md`. Phase 0 decides several choices below.
3. Work through the phases in order. Each phase ends with acceptance criteria. Don't start the next phase until the current phase passes them.
4. Commit once per phase or sub-phase, on the branch `ui/rebuild`. Never commit to `main`.
5. **Never change backend logic**: Django models, DRF views, Celery tasks, check workers or alerting. This is a UI rebuild only. If the UI needs a new read-only endpoint (for example, public stats), propose it in `DISCOVERY.md` and wait for approval.

---

## 1. Context

### 1.1 What PingBEAT is

PingBEAT is a self-hosted platform for uptime monitoring, APM, alerting and status pages. These are the capabilities it claims publicly, taken from the current meta tags:

- Uptime monitoring with **30-second checks**
- **APM** (application performance monitoring)
- **Alerting**
- **Public status pages**
- **SSL certificate tracking**
- **Incident history**
- **SVG uptime badges**
- Theme color today: `#059669` (emerald)

Check the repo for anything else, such as alert channels, check types (HTTP, TCP, ping, keyword, cron or heartbeat), regions, teams/RBAC or API keys. Put the list in `DISCOVERY.md` **[VERIFY]**. The copy must only claim features that exist.

### 1.2 Why the current UI reads as AI-generated

Audit the live site and repo for these tells, and list every instance you find in `DISCOVERY.md`:

- A centered hero with a gradient blob or glow, a generic headline ("Monitor your apps with ease") and two pill buttons
- A grid of three or six feature cards, each with a lucide or emoji icon, a two-word title and one vague sentence
- Purple/indigo gradients, glassmorphism, heavy `rounded-2xl`/`rounded-3xl`, soft drop shadows on everything
- Inter at default weights everywhere, with no typographic hierarchy
- Decorative abstract SVGs in place of **real product UI**
- Fake social proof, or none at all ("Trusted by thousands of developers")
- The same fade-up scroll-reveal on every element
- Keyword-stuffed copy that repeats the same phrase ("uptime monitoring, APM and status pages") in every section

Also note: a crawler fetching `pingbeat.in` gets **only the `<head>` metadata and no body text**. That strongly suggests a client-rendered SPA, which is bad for SEO and first paint. Confirm this in Phase 0. If it's true, it is a key reason to move the marketing pages to static or pre-rendered output (see §6).

### 1.3 What to take from the reference (New Relic), and what not to take

**Borrow the design language:**

| Pattern | What it looks like there | PingBEAT translation |
|---|---|---|
| Dense top nav with mega menus | Platform / Solutions / Pricing / Customers / Resources, each a multi-column panel. Every item is a bold name plus a one-line descriptor | Product / Use cases / Pricing / Docs / Resources, with mega menus for Product and Use cases |
| Two CTAs everywhere | Primary "start free" plus secondary "demo", repeated in the header and at section ends | Primary **"Start monitoring"** plus secondary **"Live demo"** (or "Self-host in 5 min") |
| Product-first hero | Large bold headline, then a strip of cards showing real dashboards | Headline plus a **coded, animated dashboard mock** of PingBEAT's real UI |
| Uppercase eyebrow labels | Letter-spaced category and outcome tags above headings and on cards | `UPTIME · APM · STATUS PAGES` style eyebrows and card tags |
| Tabbed product toolkit | Category tabs, each showing cards with an outcome tag, product name, one-line summary and text link | Tabs: Monitor / Diagnose / Communicate / Integrate |
| Split comparison section | Side-by-side visuals, then three icon-led benefit rows | "SaaS monitoring vs. self-hosted PingBEAT" |
| Resource grid | Cards with artwork, a content-type label and a title | Docs / Guides / Changelog cards |
| Value band | Big stacked uppercase statement, free-tier CTA, six-tile feature grid | "YOUR SERVERS. YOUR DATA." band plus six capability tiles |
| Heavy footer | Four or more link columns, social row, legal row, language selector | Product / Resources / Company / Legal columns plus GitHub, status and version |

**Don't take any of these:** New Relic's logo, wordmark, illustrations, screenshots, copy, font files or exact brand colors. PingBEAT keeps its **emerald** identity. Only the layout and density patterns are borrowed. The result should never be mistakable for a New Relic page.

### 1.4 Honesty rules (non-negotiable)

- **No fabricated social proof.** No fake customer logos, testimonials, user counts or uptime stats.
- Proof has to come from real sources:
  - Live numbers from PingBEAT's own instance through a public read-only stats endpoint (checks run, monitors, median response time). **[VERIFY]** whether this exists or is approved.
  - The GitHub repo (stars, license, last release), if public **[VERIFY]**
  - Tech credibility: "Built on Django, PostgreSQL, Redis and Celery", "Docker Compose install"
- Dashboard mocks can use **sample data**, but must be clearly product UI and never presented as a customer's real metrics.
- When there's nothing real to show, **omit the section**. Don't fake it.

---

## 2. Design direction

**One line:** dark, dense, engineered. It should feel like a control room for your infrastructure, not a startup template.

**Principles**

1. **Product is the hero.** Every major section shows real PingBEAT UI (coded, not stock art).
2. **Density over whitespace padding.** Tighter line lengths and more information per viewport, with structure kept clear by type hierarchy and 1px borders instead of shadows.
3. **Sharp, not bubbly.** Small radii (4–8px), hairline borders, no glassmorphism, no gradient blobs.
4. **Data colors carry meaning.** Green = up, amber = degraded, red = down, blue = info/traces. Accent color is never decorative noise.
5. **Motion confirms; it doesn't decorate.** Pulses on live checks, ticking numbers, bars filling in. No generic fade-up on every block.
6. **Specific copy.** Numbers, protocols and real feature names ("30-second checks from Docker", not "blazing-fast monitoring").

---

## 3. Design system (build this first)

Implement as CSS custom properties plus a Tailwind theme (Tailwind v4 `@theme`, or v3 `tailwind.config` depending on Phase 0). One source of truth: `src/styles/tokens.css`.

### 3.1 Color tokens (dark-first; a light theme is optional later)

```css
:root {
  /* Surfaces */
  --bg-0: #07090B;        /* page background, near-black with a hint of green */
  --bg-1: #0D1114;        /* section alt background */
  --bg-2: #131A1E;        /* cards, panels */
  --bg-3: #1A2328;        /* hover, raised */
  --border: #1F2A30;      /* hairlines */
  --border-strong: #2C3A41;

  /* Text */
  --fg-0: #F2F5F4;        /* headings */
  --fg-1: #C4CDCA;        /* body */
  --fg-2: #8A9893;        /* muted, captions */
  --fg-3: #5C6A65;        /* disabled, axis labels */

  /* Brand (keeps PingBEAT emerald) */
  --brand-500: #10B981;
  --brand-600: #059669;   /* current theme color: primary buttons */
  --brand-400: #34D399;   /* hover / on-dark text accents */
  --brand-950: #022C22;   /* tinted backgrounds */

  /* Semantic / data */
  --up: #22C55E;
  --degraded: #F5A524;
  --down: #EF4444;
  --info: #3B82F6;        /* traces, APM */
  --ssl: #A78BFA;         /* SSL/cert series only */

  /* Focus */
  --ring: #34D399;
}
```

Rules:
- Brand emerald is for **primary CTAs, links and live/"up" indicators**. Never use it for large background washes.
- Data colors are reserved for data. Don't use red or amber for decoration.
- Every text/background pair must meet WCAG AA contrast (≥4.5:1 for body, ≥3:1 for large text). Check with a script in Phase 1.

### 3.2 Typography

- **Sans:** `Geist` (OFL, self-hosted via `@fontsource` or local files). Alternative: `IBM Plex Sans`. **Don't use Inter.**
- **Mono:** `Geist Mono` or `JetBrains Mono`, for metrics, code, URLs, status codes and eyebrows.
- Self-host fonts and preload only the weights you use (400, 500, 600, 700). Use `font-display: swap`.

| Token | Size / line-height | Weight | Use |
|---|---|---|---|
| `display-xl` | clamp(44px, 6vw, 80px) / 1.0, tracking −0.03em | 700 | Hero headline |
| `display-lg` | clamp(36px, 4.5vw, 56px) / 1.05, tracking −0.02em | 700 | Section headlines |
| `display-md` | 32px / 1.15 | 600 | Sub-section |
| `heading` | 20px / 1.3 | 600 | Card titles |
| `body-lg` | 18px / 1.55 | 400 | Hero sub-copy, lead paragraphs |
| `body` | 16px / 1.6 | 400 | Default |
| `small` | 14px / 1.5 | 400 | Captions, nav descriptors |
| `eyebrow` | 12px / 1, mono, UPPERCASE, tracking 0.12em | 500 | Labels and tags |
| `metric` | 28–48px, mono, tabular-nums | 600 | Numbers in mocks and stats |

### 3.3 Spacing, radius, borders, elevation

- 4px base scale: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128.
- Section vertical padding: 96px desktop, 64px mobile.
- Container: `max-width: 1280px`, 24px gutters (32px at ≥1024px).
- Radius: `--r-sm: 4px` (tags, inputs), `--r-md: 6px` (buttons, cards), `--r-lg: 10px` (large panels, mocks). **Nothing above 12px.**
- Borders: 1px `--border` on every card and panel. Hover: `--border-strong` plus `--bg-3`.
- Shadows: almost none. Allow only one for floating mega menus and dropdowns: `0 16px 48px rgb(0 0 0 / 0.5)`.
- Background texture, used sparingly: a faint 1px grid (`--border` at 40% opacity, 48px cells), masked with a radial fade, **only** behind the hero and the value band.

### 3.4 Motion

- Durations: 120ms (hover), 200ms (menus), 400–600ms (section reveal). Easing: `cubic-bezier(0.2, 0.8, 0.2, 1)`.
- Allowed animations:
  - Live pulse dot on "up" monitors (scale plus opacity, 2s loop)
  - Uptime bars filling left to right once, when they enter the viewport
  - Number tickers for metrics (once only)
  - Response-time line drawing in (`stroke-dashoffset`)
  - Tab content crossfade and slide (8px)
  - Mega menu fade plus 4px translate
- Banned: parallax, floating blobs, per-element fade-up on every block, cursor followers, auto-playing carousels.
- Respect `prefers-reduced-motion: reduce` and turn **all** non-essential motion off.

### 3.5 Core components (build in `src/components/ui/`)

| Component | Variants and notes |
|---|---|
| `Button` | `primary` (emerald bg, near-black text), `secondary` (transparent, 1px border, fg-0), `ghost`, `link` (with → arrow that nudges 2px on hover). Sizes sm, md, lg. Visible focus ring. |
| `Eyebrow` | Mono uppercase label, optional leading status dot |
| `Tag` | Small bordered mono label for card outcome tags, e.g. `REDUCE MTTR` |
| `Card` | Bordered panel. Slots: tag row, title, body, footer link. Hover state. |
| `Tabs` | Accessible (roving tabindex, arrow keys). Underline indicator animates between tabs. |
| `MegaMenu` | Hover-intent open (150ms delay) **and** click/keyboard open. Escape closes. Focus is trapped while open on mobile. |
| `Section` | Wrapper with container, padding, optional `alt` background and optional eyebrow/heading/sub slots |
| `StatusDot` | up / degraded / down / paused, with optional pulse |
| `CodeBlock` | Mono, copy button, minimal syntax highlighting (shell, yaml, html) |
| `Badge` | Renders PingBEAT's real SVG uptime badge (or a faithful replica) |
| `MetricTile` | Label (eyebrow), big mono number, delta, sparkline slot |
| `LogoWall` | **Only if real logos exist [VERIFY].** Otherwise not built. |

### 3.6 Product-mock components (the most important visual work)

Build these as **real React/SVG components** driven by typed fixture data (`src/data/demo/*.ts`) with a seeded random generator, so they're deterministic. No PNG screenshots. They should look exactly like PingBEAT's real app UI after the restyle (Phase 7).

1. **`UptimeBars`**: 90 vertical bars (days), colored up/degraded/down. Tooltip on hover shows the date, uptime % and number of incidents. Shows the overall % on the right.
2. **`ResponseTimeChart`**: Line or area chart of p50/p95 response time over 24h, with a hover crosshair. Use a lightweight library (`uplot`, or hand-rolled SVG). **Don't use Chart.js defaults.**
3. **`MonitorTable`**: Rows of monitors (name, URL in mono, type, interval `30s`, status dot, last-check time, 24h sparkline, SSL days remaining). One row flips to "down" and back on a timer, to show live behavior.
4. **`IncidentTimeline`**: Vertical timeline: detected → alert sent (channel) → acknowledged → resolved, with timestamps and duration.
5. **`StatusPagePreview`**: Miniature public status page: company name placeholder, "All systems operational" banner, component list with uptime bars.
6. **`SSLCard`**: Certificate issuer, expiry countdown and a warning state at 14 days or fewer.
7. **`TraceWaterfall`** (APM): Spans for a slow request (`GET /api/orders` → `db.query` → `redis.get` → `external.http`), with durations. **[VERIFY]** which APM data PingBEAT actually captures. Match it.
8. **`AlertRouting`**: Small diagram showing monitor → rule → channels (only channels that exist [VERIFY]).

Compose these into a **`HeroDashboard`**: a framed app window (top bar with fake URL `app.pingbeat.in`, sidebar, main area) showing MonitorTable, a ResponseTimeChart and a MetricTile row.

---

## 4. Information architecture

### 4.1 Sitemap (marketing)

```
/                         Home
/product                  Platform overview
/product/uptime           Uptime monitoring (30s checks, check types, regions [VERIFY])
/product/apm              APM (traces, slow endpoints, error rates)
/product/status-pages     Public status pages + SVG badges
/product/alerting         Alert rules, channels, escalation [VERIFY]
/product/ssl              SSL/certificate monitoring (could be folded into uptime)
/self-hosting             Why self-host, install guide summary, architecture diagram
/pricing                  Plans [VERIFY: does pricing exist? If free/open source, page = "Free & self-hosted" + comparison]
/docs                     Link to existing docs (or placeholder) [VERIFY]
/changelog                Release notes (MD/MDX driven)
/about                    Keep the existing about content, restyled
/status                   PingBEAT's own status page (dogfooding)
/login  /signup           Restyled in Phase 7 (app)
/privacy  /terms          Legal
404                       Custom, on-brand
```

Keep all existing URLs working. If a route is renamed, add a 301 redirect.

### 4.2 Header

- Left: PingBEAT logo (existing wordmark; refine the type if needed, but keep the name and casing **PingBEAT**).
- Center nav: **Product ▾**, **Use cases ▾**, **Pricing**, **Docs**, **Resources ▾**.
- Right: `Log in` (text link), `Live demo` (secondary), `Start monitoring` (primary).
- Sticky. Transparent over the hero, then `--bg-0` at 85% opacity with `backdrop-filter: blur(8px)` and a bottom border after 8px of scroll.
- Optional thin announcement bar above it ("v2.x released: SVG badges now support dark mode →") **only if there's a real release [VERIFY].**

**Product mega menu** (3 columns plus a featured panel):

| Monitor | Diagnose | Communicate | Featured |
|---|---|---|---|
| **Uptime**: HTTP checks every 30s | **APM**: Trace slow endpoints | **Status pages**: Public, branded uptime | Card: "Self-host in 5 minutes" plus docker command snippet |
| **SSL**: Expiry & chain checks | **Incidents**: Full history & timelines | **Badges**: SVG uptime for READMEs | |
| **Alerting**: Rules & channels | | | |

**Use cases mega menu:** Indie devs and side projects · Startups · Agencies managing client sites · Internal tools and APIs · Students and homelabs. Edit to what's true for the actual audience **[VERIFY]**.

**Resources:** Docs · Changelog · GitHub · Blog/guides (only if they exist) · System status.

Mobile: full-screen sheet, accordion sections, CTAs pinned at the bottom.

### 4.3 Footer

- Top row: a short value statement plus the two CTAs.
- Four columns: **Product** (all product pages) · **Resources** (Docs, Changelog, GitHub, Status) · **Company** (About, Contact) · **Legal** (Privacy, Terms).
- Bottom row: © year PingBEAT · version string (from the build env) · live status dot linking to `/status` ("All systems operational", fetched from the real status endpoint, falling back to a static link) · social icons (GitHub, LinkedIn, X, only those that exist).

---

## 5. Homepage, section by section

All copy below is a **draft**. Keep the tone: concrete, technical, confident, no hype words ("revolutionary", "seamless", "supercharge", "effortless"). Sher should review the copy **[VERIFY]**.

### S1. Hero (full width, grid background)

- Layout: left column (5/12) has the text, right column (7/12) has the `HeroDashboard`. On ≤1024px they stack, with the dashboard below the CTAs and a horizontal scroll inside the frame if needed.
- Eyebrow: `● SELF-HOSTED OBSERVABILITY` (pulsing green dot)
- H1 (`display-xl`): **Every endpoint. Every 30 seconds. On your own servers.**
- Sub (`body-lg`, max 52ch): PingBEAT checks your sites and APIs, traces slow requests, alerts the right people and publishes a status page — from infrastructure you control.
- CTAs: `Start monitoring` (primary) · `Live demo →` (secondary)
- Below the CTAs, in mono and small: `$ docker compose up -d` with a copy button, then "Up in under 5 minutes" **[VERIFY install time and command]**
- Under the hero, a **4-card strip** in the reference's style (horizontal scroll on mobile, prev/next controls on desktop). Each card is a mini mock plus caption: *Uptime bars* · *Response time* · *Incident timeline* · *Status page*. Clicking a card scrolls to its section.

### S2. Proof strip (real only)

Pick whichever options are true **[VERIFY]**:
- **Option A, live numbers** from the public stats endpoint: `1.2M checks run · 30s interval · 142ms median response · 99.97% platform uptime`, shown as mono tickers with a small "live" eyebrow.
- **Option B, the stack:** "Built on" plus monochrome marks for Django, PostgreSQL, Redis, Celery, Docker. These are tech logos used descriptively, not customer claims.
- **Option C, GitHub:** stars, license, latest release tag.
- Never show "Trusted by" logos unless they're real customers with permission.

### S3. Platform toolkit (tabs, the core of the page)

- Eyebrow `PLATFORM`, H2: **One place to watch, diagnose and communicate.**
- Tabs: **Monitor · Diagnose · Communicate · Integrate**
- Each tab: a 2-column layout. Left has 2–3 cards in the reference's card style. Right has the matching mock component, large.

| Tab | Cards (tag → title → one line → link) | Mock |
|---|---|---|
| Monitor | `DETECT FASTER` → Uptime checks → "HTTP(S) checks every 30 seconds with status-code and keyword assertions [VERIFY]." → Explore uptime · `PREVENT OUTAGES` → SSL tracking → "Know about expiring certificates two weeks before your users do." | `MonitorTable` + `SSLCard` |
| Diagnose | `REDUCE MTTR` → APM → "See which endpoint, query or external call made a request slow." · `LEARN FROM IT` → Incident history → "Every outage, with a timeline from detection to resolution." | `TraceWaterfall` + `IncidentTimeline` |
| Communicate | `BUILD TRUST` → Status pages → "A public page your users can check before they open a ticket." · `SHOW IT OFF` → SVG badges → "Drop live uptime into any README." (show the real badge plus a markdown snippet) | `StatusPagePreview` + `Badge` |
| Integrate | `ROUTE ALERTS` → Alerting → "Send alerts to [channels VERIFY] with per-monitor rules." · `AUTOMATE` → REST API → "Manage monitors from CI or scripts [VERIFY]." | `AlertRouting` + `CodeBlock` (curl example) |

### S4. Deep-dive feature rows (alternating)

Three rows, alternating text left/right with a mock opposite. Each row has an eyebrow, an H3, a short paragraph, 3 checklist bullets (mono check icons, not emoji) and a link.

1. **Uptime:** 90-day `UptimeBars` with a hover tooltip demo.
2. **APM:** `ResponseTimeChart` (p50/p95) with an annotated spike ("deploy #142") **[VERIFY: does APM support deploy markers? If not, drop the annotation]**.
3. **Status pages:** `StatusPagePreview` in a browser frame with a custom-domain URL **[VERIFY custom domains]**.

### S5. Split comparison: why self-hosted

- Eyebrow `SELF-HOSTED`, H2: **Your monitoring shouldn't go down with someone else's cloud.**
- Two columns side by side:
  - **Typical SaaS monitoring:** per-monitor pricing, data on a third-party server, check-interval limits on free tiers, vendor lock-in.
  - **PingBEAT:** runs on your VPS or cluster, your Postgres holds your data, 30s checks with no per-check billing **[VERIFY pricing model]**, export anytime **[VERIFY]**.
- Keep it factual. Don't name competitors.
- Below that, three icon-led benefit rows: **Data ownership** · **Predictable cost** · **Full control** (each with one sentence).

### S6. Architecture (credibility for a technical audience)

- A clean SVG diagram: `Celery beat → check workers → Redis → PostgreSQL → Django/DRF API → React dashboard`, plus `→ alert channels` and `→ public status page`. **Get the real architecture from the repo [VERIFY]** and don't invent components.
- Beside it: a `CodeBlock` with a minimal `docker-compose.yml` excerpt or install steps.

### S7. Resources grid

- 3–4 cards: **Docs: Quick start** · **Guide: Monitoring a Django app** · **Changelog: latest release** · **GitHub**. Each card has a content-type eyebrow (`DOCS`, `GUIDE`, `RELEASE`, `REPO`), a title and generated abstract artwork (simple geometric SVG in brand and data colors, consistent style, **no stock images, no AI imagery**).
- Only link to content that exists. If there are fewer than 3 real items, show 2 or merge this section into the footer CTA.

### S8. Value band (closing CTA)

- Full-width `--bg-1` with the grid texture.
- Stacked uppercase display text, two lines: **YOUR SERVERS.** / **YOUR UPTIME.**
- Sub: "Start with one monitor. Scale to hundreds."
- CTAs: `Start monitoring` · `Read the docs`
- A six-tile capability grid below (icon, name, 1 line): 30s checks · SSL tracking · APM · Incident history · Status pages · SVG badges.

### S9. Footer (see §4.3)

---

## 6. Technical implementation

### 6.1 Phase 0 decides the stack

Inspect the repo and answer these in `DISCOVERY.md`:

1. How is the landing page served today? (Django templates? React SPA via Vite/CRA? A separate static site?) Where is it hosted? (S3 + CloudFront, Nginx, Vercel, etc.)
2. Is the app (dashboard) a React SPA? Which router, styling and component library?
3. Is Tailwind present, and which version?
4. Which public endpoints exist (status page data, badges, stats)?
5. Is there existing analytics or an SEO setup to keep?
6. Is the current landing page client-rendered (empty HTML body)?

### 6.2 Recommended approach (adapt to Phase 0 findings)

**Marketing site, preferred:** **Astro + React islands + Tailwind + TypeScript**
- Static HTML for every marketing page means real SEO and fast LCP.
- Interactive mocks (tabs, charts, mega menu) hydrate as islands (`client:visible`, or `client:idle` for the header).
- Deploy as static files to whatever hosts it today (S3/CloudFront, Nginx).
- Charts: hand-rolled SVG or `uplot`. Animation: CSS plus `motion` (Framer Motion) only inside islands.

**Fallback A**: the landing page currently lives inside the React SPA and splitting it is too disruptive. Keep it in React and add pre-rendering (`vite-plugin-ssr`/`vike` or `react-snap`-style prerender) so the HTML has content.

**Fallback B**: the landing page is Django templates. Keep the templates. Use Tailwind (standalone CLI or `django-tailwind`) and compile the React mock components as small islands with Vite (`django-vite`). Everything else stays server-rendered.

Document the choice and the reason in `DISCOVERY.md` before writing code.

### 6.3 Suggested structure (Astro variant)

```
marketing/
  astro.config.mjs
  src/
    styles/tokens.css, globals.css
    layouts/BaseLayout.astro          # head/meta/OG, header, footer
    components/
      ui/        Button, Eyebrow, Tag, Card, Tabs, Section, StatusDot, CodeBlock, MetricTile
      nav/       Header, MegaMenu, MobileNav, Footer, AnnouncementBar
      mocks/     HeroDashboard, UptimeBars, ResponseTimeChart, MonitorTable,
                 IncidentTimeline, StatusPagePreview, SSLCard, TraceWaterfall, AlertRouting
      sections/  Hero, ProofStrip, Toolkit, FeatureRow, SelfHostedCompare,
                 Architecture, ResourcesGrid, ValueBand
    data/
      demo/      monitors.ts, incidents.ts, traces.ts, seed.ts   # deterministic fixtures
      nav.ts     # single source for header + footer links
      copy/      home.ts, product-*.ts                           # all copy outside components
    pages/
      index.astro, product/index.astro, product/[slug].astro,
      self-hosting.astro, pricing.astro, changelog/*.md, about.astro,
      privacy.astro, terms.astro, 404.astro
  public/ fonts/, og-image.png, favicon.svg
```

Rules:
- **All copy lives in `src/data/copy/*.ts`**, so Sher can edit text without touching layout.
- Navigation links live in **one** `nav.ts` that the header, mega menus, mobile nav and footer all use.
- No component library such as shadcn defaults or MUI. That's part of what makes sites look templated. Small custom components only.
- Icons: one consistent set (`lucide` at 1.5px stroke is fine **if** restyled at 16–20px and used sparingly), or custom SVG. No emoji.

### 6.4 SEO and metadata

- Keep the current title/description intent, but **de-stuff** the keywords. Give each page a unique title and description.
- Keep or regenerate `og-image.png` (1200×630) in the new style: dark background, hero headline, a crop of the dashboard mock.
- Add JSON-LD `SoftwareApplication` on the home page and `Organization` site-wide.
- `sitemap.xml`, `robots.txt`, canonical URLs, `theme-color` stays `#059669`.
- Every page renders meaningful HTML without JavaScript. Verify with `curl https://<preview>/ | grep "<h1"`.

### 6.5 Performance budgets

- Lighthouse (mobile): **Performance ≥ 95, Accessibility = 100, Best Practices ≥ 95, SEO = 100**.
- LCP < 2.0s, CLS < 0.05, INP < 200ms on a mid-tier mobile profile.
- JS shipped on the home page: **< 120 KB gzipped** in total. Fonts < 100 KB in total (subset and woff2).
- The hero dashboard mock's first render must be static SVG/HTML, with interactivity hydrating afterward, so LCP isn't blocked by JS.

### 6.6 Accessibility

- Semantic landmarks (`header`, `nav`, `main`, `footer`), one `h1` per page, logical heading order.
- Mega menus and tabs fully usable by keyboard, with correct ARIA (`aria-expanded`, `aria-controls`, `role="tablist"` etc.).
- Mocks: decorative parts get `aria-hidden`. Give each mock a short `aria-label` summary ("Example dashboard showing 6 monitors, one degraded").
- Status is never shown by color alone: pair it with an icon or text.
- Visible focus rings everywhere. Skip-to-content link.
- `prefers-reduced-motion` honored (see §3.4).

---

## 7. Other marketing pages

### 7.1 Product page template (`/product/[slug]`)
1. Hero: eyebrow (product name), H1 outcome headline, sub, two CTAs, the large mock for that product.
2. "How it works": 3 numbered steps with small mocks or code.
3. Capability grid: 6 tiles of real, specific capabilities **[VERIFY each]**.
4. Deep-dive rows: 2–3, alternating.
5. A related-products strip linking to the other product pages.
6. Value band CTA.

Write one copy file per product: uptime, apm, status-pages, alerting, ssl.

### 7.2 Pricing
**[VERIFY]** the real model before building. Two variants:
- **Free / open-source self-hosted:** one big "Free forever, self-hosted" panel listing everything included, plus an optional "Managed/hosted (coming soon)" card **only if planned**, plus an FAQ (hardware requirements, upgrades, data retention, support).
- **Tiered:** 3 columns in the reference's tier style (name, price, 6–8 feature bullets, individual CTA), then a full feature-comparison table with a sticky header, then the FAQ.

### 7.3 Self-hosting
Requirements (CPU/RAM/Postgres/Redis versions **[VERIFY]**), a 3-step install with copyable code blocks, the architecture diagram, an upgrade path and a backup note.

### 7.4 Changelog
MD/MDX files (`changelog/YYYY-MM-DD-vX.Y.md`), rendered as a timeline with version tags and type labels (`NEW`, `IMPROVED`, `FIXED`).

### 7.5 About
Keep the existing about-page content (Sher previously built about-page enhancements). Move it onto the new layout and remove generic filler.

### 7.6 404
Dark page: a mono `404`, a `StatusDot` in the down state, "This page is down. Everything else is up." Links to Home, Docs and Status.

---

## 8. App UI (Phase 7, after marketing ships)

Apply the same tokens and components to the product so the marketing mocks and the real app match.

- **Auth** (`/login`, `/signup`, password reset): split layout. Form on the left; on the right, a small live mock (UptimeBars) with one line of copy. Clear errors, and keep the existing auth API untouched.
- **Dashboard shell:** 240px left sidebar (Monitors, Incidents, APM, Status pages, Alerts, Settings), a top bar with search (⌘K, if feasible), environment/team switcher **[VERIFY]** and user menu. Content area uses `Section`/`Card` primitives.
- **Monitors list:** becomes the real `MonitorTable` (same component as the mock, fed by the API).
- **Monitor detail:** header (name, URL, status, interval), MetricTile row (uptime 24h/7d/30d, avg response, SSL days), ResponseTimeChart, UptimeBars, recent incidents.
- **Incidents:** list plus the IncidentTimeline detail view.
- **Public status pages:** restyled with the same tokens. Must stay lightweight and also work in light mode for end users. Add a `light` token set for status pages only.
- **SVG badges:** refresh the badge design (flat, mono font, up/down colors). Keep URL and query-param compatibility, because existing READMEs embed them.

Rule for this phase: **only the presentation layer changes.** API contracts, data fetching and state logic stay as they are unless a bug is found. Report any bug instead of silently fixing backend code.

---

## 9. Phased execution plan

| Phase | Scope | Acceptance criteria |
|---|---|---|
| **0. Discovery** | Audit the repo and live site. Answer §6.1. Screenshot the current pages (Playwright) to `docs/ui-rebuild/before/`. List AI-tells (§1.2), features (§1.1) and open questions. | `DISCOVERY.md` complete. Stack decision recorded. Before-screenshots saved. **Stop and ask Sher to answer the [VERIFY] list.** |
| **1. Foundations** | Project scaffold (per §6.2), tokens, fonts, Tailwind theme, global CSS, contrast-check script, `BaseLayout` with SEO head. | A tokens demo page (`/_styleguide`, excluded from the sitemap) shows colors, type scale and spacing. All AA contrast checks pass. |
| **2. UI primitives** | Everything in §3.5. | Styleguide shows every variant and state (hover, focus, disabled). Keyboard test passes for Tabs and MegaMenu. |
| **3. Product mocks** | Everything in §3.6 plus deterministic fixtures. | Each mock renders statically (no JS) and hydrates interactively. Reduced-motion mode is static. Looks right at 360, 768, 1280 and 1920px. |
| **4. Header + footer** | §4.2, §4.3, mobile nav. | Mega menus work by mouse, keyboard and touch. Sticky behavior is correct. No layout shift on load. |
| **5. Homepage** | S1–S9. | Matches §5. Lighthouse targets met (§6.5). `curl` shows the h1 and section copy in the HTML. |
| **6. Remaining marketing pages** | §7 (product ×5, pricing, self-hosting, changelog, about, legal, 404), redirects, sitemap, OG image. | All routes are live in the preview. No broken links (run a link checker). Old URLs redirect. |
| **7. App reskin** | §8. | All app flows work exactly as before (manual plus existing tests). Badges stay backward-compatible. |
| **8. QA & launch** | §10 checklists, after-screenshots, cross-browser checks, deploy. | Every checklist item ticked. Before/after screenshots committed. Sher approves the preview, then production deploy. |

---

## 10. QA checklists

### 10.1 "Doesn't look AI-generated" checklist
- [ ] No gradient blobs, glows, glassmorphism or purple/indigo anywhere
- [ ] No radius above 12px; cards use 1px borders, not shadows
- [ ] No Inter; Geist (or Plex) plus a mono font in use with a clear hierarchy
- [ ] Every major section shows real PingBEAT UI (coded mock), not abstract art
- [ ] No 3-card "icon + Fast / Secure / Reliable" grids
- [ ] Copy has specific numbers, protocols and feature names; no banned hype words
- [ ] Animations are purposeful (pulses, bars, tickers), not fade-up on everything
- [ ] Social proof is real or absent
- [ ] Section rhythm varies (tabs, split, rows, band), not the same block repeated

### 10.2 Functional
- [ ] Every link and CTA goes somewhere real (signup, demo, docs, GitHub)
- [ ] Forms (if any) validate and show errors accessibly
- [ ] The live status dot in the footer handles API failure gracefully
- [ ] 404 works; old URLs redirect

### 10.3 Cross-browser and device
- [ ] Chrome, Firefox and Safari (latest), iOS Safari, Android Chrome
- [ ] 360px, 390px, 768px, 1024px, 1280px, 1440px and 1920px widths
- [ ] Nothing scrolls horizontally except intended mock overflow

### 10.4 Performance, accessibility, SEO
- [ ] Lighthouse targets from §6.5 met on Home, a product page and Pricing
- [ ] axe-core: 0 violations
- [ ] Meta, OG, JSON-LD, sitemap and robots present and correct
- [ ] Reduced motion verified

---

## 11. Open questions for Sher ([VERIFY] summary)

1. The full real feature list: check types, alert channels, regions, API, teams, custom domains for status pages, deploy markers in APM.
2. Pricing model: free/open source, tiered or hosted-planned?
3. Is the repo public? Can GitHub stats be shown?
4. Is a public read-only stats endpoint allowed for live numbers in the proof strip?
5. The exact install command and approximate setup time.
6. Is there a live demo instance (read-only demo account)? Where should "Live demo" go?
7. Are there real users/projects whose names can be shown, with permission?
8. Hosting and deploy pipeline for the marketing site, and whether it can be separated from the app.
9. Social links to include.
10. Copy approval: the hero headline and section headings in §5.

---

## 12. Kickoff prompt for Claude Code

Paste this into Claude Code from the PingBEAT repo root, with this file saved at `docs/ui-rebuild/PLAN.md`:

```
Read docs/ui-rebuild/PLAN.md fully. We are rebuilding PingBEAT's UI per that plan.
Create branch ui/rebuild. Execute Phase 0 (Discovery) only: inspect the repo and the
live site, take before-screenshots with Playwright, and write docs/ui-rebuild/DISCOVERY.md
answering §6.1, listing AI-tells (§1.2), the verified feature list (§1.1), your stack
recommendation (§6.2) with reasons, and every [VERIFY] question you could not answer
from the code. Do not modify backend logic. Do not start Phase 1 until I answer the
open questions. Then continue phase by phase, committing after each, and stop at the
end of each phase to show me screenshots and the acceptance-criteria results.
```
