# Phase 0 — Discovery

> **Status:** the rebuild described here has shipped. QA results, the two
> defects it turned up and the remaining gaps are in [QA.md](QA.md).

Answers to §6.1 of [PLAN.md](PLAN.md), plus the verified feature list (§1.1), the
AI-tells audit (§1.2) and the stack decision (§6.2).

Everything below was read out of this repository. Items I could **not** settle from
the code are collected in [§6 Open questions](#6-open-questions-for-sher) and are
marked `[VERIFY]` — I have not guessed at any of them, and no copy shipped in this
rebuild depends on an unanswered one.

---

## 1. Stack audit (§6.1)

| Question | Answer |
|---|---|
| **How is the landing page served?** | It is a route (`/`) inside a single React 18 SPA built by Vite 5. Source: [frontend/src/pages/LandingPage.jsx](../../frontend/src/pages/LandingPage.jsx), 1033 lines. There are no Django templates for marketing — `backend/` serves JSON only (DRF), plus `sitemap.xml`/`robots.txt`. |
| **Where is it hosted?** | Vercel. [frontend/vercel.json](../../frontend/vercel.json) rewrites `/api/*` and `/sitemap.xml` and `/robots.txt` to `https://api.pingbeat.in`, then catch-alls `/(.*)` → `/index.html`. The API runs separately on a VPS behind nginx (see [docker-compose.prod.yml](../../docker-compose.prod.yml)). |
| **Is the app a React SPA? Router/styling/components?** | Yes. `react-router-dom` v6 (`BrowserRouter`, flat `<Routes>` in [frontend/src/App.jsx](../../frontend/src/App.jsx)). Styling is Tailwind utility classes written inline. **No component library** — no shadcn, no MUI, no Radix. All 16 components in `src/components/` are hand-rolled. |
| **Is Tailwind present, and which version?** | Yes, **Tailwind v3.4** (`tailwind.config.js`, `postcss.config.js`, `@tailwind` directives in `src/index.css`). So the design system is a `theme.extend` config, **not** a v4 `@theme` block. |
| **Which public (unauthenticated) endpoints exist?** | `GET /api/public-status/<slug>/` (status page data), `GET /api/monitors/<pk>/badge/` (SVG badge), `POST /api/apm/ingest/` (API-key auth, not public read), plus `sitemap.xml` and `robots.txt` from Django. **There is no public read-only stats endpoint.** |
| **Existing analytics / SEO to keep?** | Both, and both are kept. Analytics: `@vercel/analytics` (`<VercelAnalytics />` in `App.jsx`) and [src/googleAnalytics.js](../../frontend/src/googleAnalytics.js). SEO: static meta + `@graph` JSON-LD in `index.html`, and a per-route [SeoHead](../../frontend/src/components/SeoHead.jsx) that imperatively patches `document.head`. The comparison routes (`/compare/pingbeat-vs-*`) are deliberate SEO surface and must keep working. |
| **Is the landing page client-rendered (empty body)?** | **Yes — confirmed.** The built `dist/index.html` body is exactly `<div id="root"></div>` plus the module script. A crawler that does not execute JS sees the `<head>` and no body copy at all. This matches the symptom described in §1.2 of the plan. |

### 1.1 Build baseline (before this rebuild)

```
dist/index.html                 4.77 kB │ gzip:   1.45 kB
dist/assets/index-*.css        52.56 kB │ gzip:   9.17 kB
dist/assets/index-*.js        548.05 kB │ gzip: 149.83 kB   ← one chunk, no splitting
```

149.83 kB gzipped of JS on first paint, against the plan's **< 120 kB** budget (§6.5).
Every route — dashboard, APM, the 1045-line SDK docs page — is in the single chunk a
visitor to `/` downloads. Route-level code splitting is therefore part of this rebuild,
not an optional extra.

---

## 2. Verified feature list (§1.1)

Read from [backend/monitoring/models.py](../../backend/monitoring/models.py),
[tasks.py](../../backend/monitoring/tasks.py) and [urls.py](../../backend/monitoring/urls.py).
**Only these claims may appear in copy.**

### Real — safe to claim

| Capability | Evidence |
|---|---|
| **HTTP(S) checks** with methods `GET POST PUT DELETE HEAD` | `Monitor.HTTP_METHOD_CHOICES` |
| Custom **request headers** (JSON) and **request body** | `Monitor.headers`, `Monitor.body` |
| **Expected status code** assertion | `Monitor.expected_status` (default 200) |
| **Keyword assertion** on the response body | `Monitor.keyword`, `Monitor.assert_keyword` |
| **Max-response-time assertion** | `Monitor.assert_max_response_time_ms` |
| **Per-monitor interval**, any positive number of seconds | `Monitor.interval_seconds`, default **300** |
| **30-second scheduler tick** | `check_monitors` runs every 30s and dispatches any monitor whose `interval_seconds` has elapsed (`tasks.py:115,133`). See the honesty note below. |
| **Configurable timeout** | `Monitor.timeout_seconds` (default 30) |
| **SSL certificate tracking** — expiry date, issuer, days remaining, warning flag | `Monitor.ssl_expiry`, `ssl_issuer`; `MonitorLog.ssl_expiry_date`, `ssl_days_remaining`, `ssl_warning`; `check_ssl_expiry()` at `tasks.py:63` |
| **Alert channels: Email, Slack, Discord, custom Webhook** | `Monitor.NOTIFICATION_CHANNEL_CHOICES`; `send_monitor_alert` at `tasks.py:268` |
| **Per-monitor alert routing** | `Monitor.notification_channel`, `Monitor.webhook_url`, `Monitor.email_alerts` |
| **Incidents opened and closed automatically**, with duration | `Incident.started_at / resolved_at / duration_seconds` |
| **Public status pages**, public or private, with monitor selection | `StatusPage` model + `GET /api/public-status/<slug>/` |
| **SVG uptime badges** | `GET /api/monitors/<pk>/badge/` |
| **Maintenance windows** | `MaintenanceWindow` model |
| **Monitor tags** | `Monitor.tags` (comma-separated) |
| **Log explorer** over raw check results | `GET /api/logs/` + `LogsExplorer.jsx` |
| **APM** via SDK + API key: per-endpoint latency, **p95 / p99**, error rate, request counts, Apdex | `Application.api_key`, `ApiMetric`, `ApiMetricSummary`; `/api/apm/{ingest,analytics,endpoints,traffic,errors}/` |
| **APM slow-endpoint alerting** by email | `check_apm_slow_endpoints` at `tasks.py:562` |
| **Log retention / cleanup** | `cleanup_old_logs(days_to_keep=30)` at `tasks.py:454` |
| **Google sign-in** | `POST /api/auth/google-login/` |
| **Docker Compose install** — Postgres, Redis, Django, Celery worker, Celery beat, frontend | `docker-compose.yml` services |

**Honesty note on "30-second checks".** The dispatcher ticks every 30s; a monitor is
only checked when its own `interval_seconds` has elapsed, and the shipped default is
**300s**. So "we check everything every 30 seconds" would be false. The rebuilt copy
says **"a 30-second scheduler tick — set any monitor as tight as 30s"**, which is what
the code does.

### Does NOT exist — must not appear in copy

- **No check types other than HTTP(S).** No TCP, ICMP ping, DNS, cron or heartbeat monitors.
- **No multi-region checking.** `MonitorLog.region` exists but is a single default `'us-east'` string; nothing writes another value.
- **No teams, orgs or RBAC.** Every model is a plain `ForeignKey(User)`.
- **No public REST API for managing monitors.** The DRF endpoints are JWT-session only; there is no user-facing API-key auth for CRUD. (APM ingest has an API key, but that is write-only telemetry.)
- **No custom domains for status pages.** Slug-based only: `/status/<slug>`.
- **No deploy markers / annotations in APM.** So the plan's §S4.2 "deploy #142" annotation is dropped.
- **No distributed tracing / spans.** APM records one row per request (endpoint, method, status, duration) — **not** a parent/child span tree. So the plan's `TraceWaterfall` (§3.6.7) **cannot be built honestly** and has been replaced; see §4 below.
- **No public stats endpoint**, so no live platform numbers in the proof strip.
- **No LICENSE file in the repo**, although `LandingPage.jsx` already publishes `"license": "MIT"` in its JSON-LD. That is an existing inconsistency, flagged in §6.

---

## 3. AI-tells found in the current UI (§1.2)

Each one is a real line in the current code, with the file reference.

| Tell | Where |
|---|---|
| **Gradient-text headline** — the "…Before your users do." clause is `bg-gradient-to-r from-emerald-600 to-cyan-600 bg-clip-text text-transparent` | `LandingPage.jsx:579` |
| **Animated gradient blobs** — `slow-shift-emerald` / `slow-shift-amber` keyframes translating and scaling decorative glows on a 20s and 22s loop | `index.css` (`.animate-glow-emerald`, `.animate-glow-amber`) |
| **Glassmorphism** — a `.glass-card` utility: `bg-white/80 backdrop-blur-xl border-slate-200/70 shadow-sm` | `index.css` |
| **The same fade-up on every element** — a shared `Reveal` wrapper (`translate-y-6 opacity-0` → `translate-y-0 opacity-100`, 700ms) is applied to *every* section header and nearly every block on four pages | `components/Reveal.jsx`, used throughout `LandingPage`, `AboutPage`, `ComparePage`, `CompareHubPage` |
| **Inter at default weights** | `index.css` body rule, `tailwind.config.js` `fontFamily.sans`, and a Google Fonts `<link>` in `index.html` pulling 6 weights |
| **Soft shadows on everything** — `shadow-sm` / `shadow-md` / `shadow-lg` plus colored glow `shadow-emerald-500/20` on CTAs | `LandingPage.jsx:570,586,590` and passim |
| **Large radii** — `rounded-xl` on cards, `rounded-full` pill buttons and badges | all mock widgets, e.g. `LandingPage.jsx:21` |
| **Hover-scale on buttons** — `transform hover:scale-[1.02]` | `LandingPage.jsx:586,590` |
| **Pill "no credit card required" trust row** — generic SaaS filler on a self-hosted, free product where there is no card to begin with | `LandingPage.jsx:594` |
| **Monotone section rhythm** — 13 consecutive `py-24` sections, each one a `SectionHeader` + a grid, alternating only `bg-slate-50` / `bg-white` | `LandingPage.jsx:602–958` |
| **Keyword-stuffed copy** — a `keywords` meta with 14 comma-separated phrases, and "self-hosted uptime monitoring, APM, alerting, and status page platform with 30-second checks, SSL tracking, incident history, and SVG uptime badges" repeated **verbatim** in `index.html` description, og:description, twitter:description, `SeoHead` defaults, the landing `SeoHead`, and the JSON-LD description | `index.html`, `SeoHead.jsx:4-5`, `LandingPage.jsx:465,530-533` |
| **Vague hero sub-copy** — one 46-word sentence listing six features with no number in it | `LandingPage.jsx:582` |
| **Empty closing filler** — the footer's only bottom-row content is the phrase "Designed for reliability." | `LandingPage.jsx:1027` |

What the current page gets *right*, and what I kept: it already codes its own product
widgets (`UptimeBars`, `ResponseChart`, `IncidentCard`, `SSLTracker`,
`StatusPagePreview`) instead of using stock art, and it has **no fabricated social
proof** anywhere — no fake logos, no invented user counts. That honesty is preserved.

---

## 4. Stack decision (§6.2): **Fallback A — stay in the React SPA, add pre-rendering**

Not the preferred Astro split. Reasons, in order of weight:

1. **Phase 7 requires one component tree.** The plan's §8 says the marketing mocks and
   the real app must be the same components (`MonitorTable` "becomes the real
   MonitorTable, fed by the API"). With Astro that means a shared workspace package and
   two build pipelines to keep in sync. Inside the existing SPA it is literally the same
   import.
2. **The marketing pages are not separable today.** `/` renders `<LandingPage>` *or*
   redirects to `/dashboard` depending on `localStorage.access_token` (`HomeRoute` in
   `App.jsx`), and the header CTA flips to "Go to Dashboard" on the same signal. `/about`
   and the five `/compare/*` SEO routes share `SeoHead` and `BrandLogo` with the app.
   Splitting them means duplicating the header and losing the auth-aware CTA.
3. **One Vercel project, one catch-all rewrite.** `vercel.json` currently ends with
   `/(.*)` → `/index.html` and proxies `/api/*` to `api.pingbeat.in`. Introducing a second
   framework means restructuring the project root and the rewrite order — risk taken on
   the deploy path, for zero visual gain.
4. **Tailwind v3 is already wired** through PostCSS for both marketing and app, so one
   `theme.extend` covers everything.

**What I do instead of accepting Astro's SEO advantage for free:**

- **Route-level code splitting** (`React.lazy` + `Suspense`) so `/` ships only the
  landing chunk, not the dashboard, APM and SDK-docs pages.
- **A static, crawlable SEO shell** inside `#root` in `index.html`: the real `<h1>`,
  the hero sub-copy and the primary nav/CTA links, as server-free static HTML. React
  replaces it on hydration. A crawler that runs no JS now gets the headline and the copy
  instead of an empty `<div>`. This closes most of the §6.4 gap (`curl | grep "<h1"`
  passes) without a framework migration.
- **Self-hosted fonts**, killing the render-blocking Google Fonts round trip.

Full static pre-rendering (`vike`/`react-snap`) remains the right long-term move for the
`/compare/*` pages and is recorded as follow-up work — it is a build-pipeline change
with its own risk, and it is not a prerequisite for the visual rebuild.

### 4.1 Deviations from the plan, and why

| Plan item | What shipped | Why |
|---|---|---|
| §3.6.7 `TraceWaterfall` | **Replaced** by `EndpointBreakdown` — the real APM view: endpoints ranked by p95, with request count, error rate and an Apdex column | APM stores one flat row per request (`ApiMetric`), not spans. A waterfall of `db.query → redis.get → external.http` would be inventing a feature. |
| §S4.2 "deploy #142" spike annotation | **Dropped** | No deploy markers in the data model. |
| §S2 Option A, live platform numbers | **Dropped** | No public stats endpoint exists, and adding one is a backend change the plan forbids without approval. |
| §S2 Option C, GitHub stars | **Deferred** | Needs `[VERIFY]` 3 and would mean a client-side call to the GitHub API on every page load. Shipped the **stack** proof (Option B) instead, which is verifiable from `docker-compose.yml`. |
| §3.5 `LogoWall` | **Not built** | No real customer logos. Per §1.4, the section is omitted rather than faked. |
| §4.1 sitemap: `/pricing`, `/docs`, `/changelog`, `/product/*` ×5 | **Not built** | Pricing model is `[VERIFY]` 2; there is no docs site or changelog content to link. Per §S7, "only link to content that exists." The nav points at the five real destinations instead. |
| §4.1 `/self-hosting` | **Built** | Every fact on it comes from `docker-compose.yml`, so it needed no verification. |
| §6.2 Astro | React SPA (Fallback A) | See above. |

---

## 5. Before/after screenshots

`docs/ui-rebuild/before/` holds the pre-rebuild state of `/` (1440px and 390px),
`/about`, `/login`, `/compare` and a 404 URL. `docs/ui-rebuild/after/` holds the same
set post-rebuild.

Captured with **headless Chrome** (`--headless=new --screenshot`) against
`vite preview` on the production build, not Playwright — Playwright and its browser
download are not installed here, and adding a ~300 MB dev dependency to take six
screenshots was not a trade I made unprompted. The capture command is in
[screenshot.ps1](screenshot.ps1) if you want to re-run or extend the matrix.

---

## 6. Open questions for Sher ([VERIFY] summary)

Numbered as in §11 of the plan. **1, 5 and 8 are answered from the code**; the rest need you.

1. ~~Full feature list~~ — **answered in §2 above.** Confirm I have not missed a feature that lives somewhere I did not look.
2. **Pricing model?** No pricing code, no plans, no billing anywhere in the repo. I built **no** `/pricing` page. If the answer is "free and self-hosted forever", say so and I will add the single-panel variant from §7.2.
3. **Is the repo public, and can GitHub stats be shown?** `origin` is `https://github.com/UttamKuma04/pingbeat.git`. I did not query the GitHub API to find out whether it is public, and I show no star counts.
4. **Is a public read-only stats endpoint allowed?** Currently none exists. Needed before any live platform numbers can be shown.
5. ~~Exact install command and setup time~~ — the command is `docker compose up -d --build` from the repo root. **The "under 5 minutes" claim is NOT shipped** — I have not timed a cold install, so the page states the six services that come up and no duration.
6. **Is there a live demo instance / read-only demo account?** I found none. **Every "Live demo" CTA from the plan is therefore not shipped** — the secondary CTA is `Self-host it →` pointing at `/self-hosting`. Give me a demo URL and it becomes a one-line change in `src/data/nav.js`.
7. **Any real users or projects whose names can be shown, with permission?** Assumed none. No social proof section exists.
8. ~~Hosting and deploy pipeline~~ — **answered:** Vercel, auto-deploying from `main`, config in `vercel.json`. Marketing is *not* separated from the app, by decision in §4.
9. **Which social links?** Only GitHub is shipped, because it is the only one I can derive from the repo. No X, no LinkedIn.
10. **Copy approval.** The hero headline is **"Every endpoint. Every check. On hardware you own."** — I changed the plan's draft ("Every 30 seconds") because the default interval is 300s and the draft would have been inaccurate. All homepage copy is in [frontend/src/data/copy/home.js](../../frontend/src/data/copy/home.js) so you can edit text without touching layout.

### One pre-existing inconsistency worth fixing

`LandingPage.jsx` publishes `"license": "https://opensource.org/licenses/MIT"` in its
JSON-LD and the FAQ block says "completely free and open-source under the MIT license",
but **there is no LICENSE file in the repository.** I have not added one — picking a
license is your call, not mine. Until there is one, the structured data is asserting
something the repo does not back up. The rebuilt page keeps the claim out of visible
copy; the JSON-LD assertion is carried over unchanged and should be either backed by a
`LICENSE` file or removed.
