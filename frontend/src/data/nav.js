/**
 * The single source for navigation. The header, both mega menus, the mobile
 * sheet and the footer all read from here, so a link is added or renamed in
 * exactly one place.
 *
 * Every destination below is a route that exists. Per the honesty rules,
 * nothing here points at a page we intend to build later — no /pricing while
 * the pricing model is unsettled, no /docs while there is no docs site.
 */

export const GITHUB_URL = 'https://github.com/UttamKuma04/pingbeat'

/* ── Product mega menu: three columns plus a featured panel ──────────────── */

export const PRODUCT_MENU = [
  {
    heading: 'Monitor',
    items: [
      { label: 'Uptime checks', to: '/#uptime', desc: 'HTTP(S) with status and keyword assertions' },
      { label: 'SSL tracking', to: '/#uptime', desc: 'Expiry, issuer and days remaining on every check' },
      { label: 'Alerting', to: '/#integrate', desc: 'Email, Slack, Discord or your own webhook' },
    ],
  },
  {
    heading: 'Diagnose',
    items: [
      { label: 'APM', to: '/#apm', desc: 'Per-endpoint p95, p99 and error rate' },
      { label: 'Incident history', to: '/#incidents', desc: 'Every outage, detection to resolution' },
      { label: 'Log explorer', to: '/#apm', desc: 'Filter raw check results across monitors' },
    ],
  },
  {
    heading: 'Communicate',
    items: [
      { label: 'Status pages', to: '/#status-pages', desc: 'Public or private, per-monitor selection' },
      { label: 'Uptime badges', to: '/#status-pages', desc: 'SVG badges for any README' },
      { label: 'Maintenance windows', to: '/#status-pages', desc: 'Planned work excluded from uptime' },
    ],
  },
]

export const PRODUCT_FEATURED = {
  tag: 'Self-host',
  title: 'Six services, one compose file',
  body: 'Postgres, Redis, Django, a Celery worker, Beat and the web app.',
  command: 'docker compose up -d --build',
  to: '/self-hosting',
  cta: 'Read the install guide',
}

/* ── Use cases mega menu ─────────────────────────────────────────────────── */

export const USE_CASES_MENU = [
  {
    heading: 'Who it is for',
    items: [
      { label: 'Indie developers', to: '/#self-hosted', desc: 'One VPS, no per-monitor billing' },
      { label: 'Small infra teams', to: '/#self-hosted', desc: 'Checks, incidents and APM in one place' },
      { label: 'Agencies', to: '/#status-pages', desc: 'A status page per client' },
    ],
  },
  {
    heading: 'What it replaces',
    items: [
      { label: 'vs UptimeRobot', to: '/compare/pingbeat-vs-uptimerobot', desc: 'Monitor limits and check intervals' },
      { label: 'vs Pingdom', to: '/compare/pingbeat-vs-pingdom', desc: 'Per-check pricing and data residency' },
      { label: 'vs Better Stack', to: '/compare/pingbeat-vs-better-stack', desc: 'Hosted convenience vs. ownership' },
    ],
  },
  {
    heading: 'Compare',
    items: [
      { label: 'vs Datadog', to: '/compare/pingbeat-vs-datadog', desc: 'Full APM suites and their cost' },
      { label: 'vs SigNoz', to: '/compare/pingbeat-vs-signoz', desc: 'Two self-hosted approaches' },
      { label: 'All comparisons', to: '/compare', desc: 'The full matrix' },
    ],
  },
]

/* ── Resources (simple dropdown, not a mega menu) ────────────────────────── */

export const RESOURCES_MENU = [
  { label: 'APM SDK docs', to: '/apm/doc', desc: 'Instrument Django, FastAPI, Flask or Express' },
  { label: 'Self-hosting guide', to: '/self-hosting', desc: 'Requirements, install, upgrade, backup' },
  { label: 'About PingBEAT', to: '/about', desc: 'What it is and why it exists' },
  { label: 'GitHub', href: GITHUB_URL, desc: 'Source, issues and releases' },
]

/* ── Header ──────────────────────────────────────────────────────────────── */

export const HEADER_NAV = [
  { label: 'Product', menu: 'product' },
  { label: 'Use cases', menu: 'useCases' },
  { label: 'Self-hosting', to: '/self-hosting' },
  { label: 'Resources', menu: 'resources' },
]

/*
 * The plan's secondary CTA was "Live demo". There is no demo instance and no
 * read-only demo account, so pointing at one would be a dead link. It points
 * at the install guide until a demo URL exists.
 */
export const CTA = {
  primary: { label: 'Start monitoring', to: '/register' },
  secondary: { label: 'Self-host it', to: '/self-hosting' },
}

/* ── Footer ──────────────────────────────────────────────────────────────── */

export const FOOTER_COLUMNS = [
  {
    heading: 'Product',
    items: [
      { label: 'Uptime monitoring', to: '/#uptime' },
      { label: 'APM', to: '/#apm' },
      { label: 'Status pages', to: '/#status-pages' },
      { label: 'Alerting', to: '/#integrate' },
      { label: 'Self-hosting', to: '/self-hosting' },
    ],
  },
  {
    heading: 'Compare',
    items: [
      { label: 'vs UptimeRobot', to: '/compare/pingbeat-vs-uptimerobot' },
      { label: 'vs Pingdom', to: '/compare/pingbeat-vs-pingdom' },
      { label: 'vs Better Stack', to: '/compare/pingbeat-vs-better-stack' },
      { label: 'vs Datadog', to: '/compare/pingbeat-vs-datadog' },
      { label: 'All comparisons', to: '/compare' },
    ],
  },
  {
    heading: 'Resources',
    items: [
      { label: 'APM SDK docs', to: '/apm/doc' },
      { label: 'Install guide', to: '/self-hosting' },
      { label: 'GitHub', href: GITHUB_URL },
    ],
  },
  {
    heading: 'Account',
    items: [
      { label: 'Sign in', to: '/login' },
      { label: 'Create account', to: '/register' },
      { label: 'About', to: '/about' },
    ],
  },
]
