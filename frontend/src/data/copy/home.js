/**
 * All homepage copy, so text can be edited without touching layout.
 *
 * Constraints every line here is held to:
 *   - Only claims the backend actually implements (see docs/ui-rebuild/DISCOVERY.md §2).
 *   - Numbers, protocols and real field names over adjectives.
 *   - No "revolutionary", "seamless", "supercharge", "effortless", "blazing".
 *   - No social proof that does not exist.
 */

export const HERO = {
  eyebrow: 'Self-hosted observability',
  // The plan drafted "Every 30 seconds." The scheduler ticks at 30s but the
  // shipped per-monitor default is 300s, so that headline would have been a
  // claim the code does not keep. This one is true as written.
  headline: 'Every endpoint. Every check. On hardware you own.',
  sub: 'PingBEAT checks your sites and APIs on a 30-second tick, tracks certificate expiry, records every incident, traces slow endpoints and publishes a status page — from a server you control.',
  command: 'docker compose up -d --build',
  // Deliberately the service list rather than "up in 5 minutes": nobody has
  // timed a cold install, so the duration would be invented.
  commandNote: 'Brings up Postgres, Redis, Django, a Celery worker, Beat and the web app.',
}

/* S2 — proof strip. Option B from the plan (the stack), because it is the only
 * one that is verifiable today: no public stats endpoint exists, and GitHub
 * numbers need sign-off. Tech names used descriptively, never as customers. */

// `slug` selects the mark in src/data/stackMarks.js. Name and role are copy
// and live here; the SVG geometry lives there.
export const STACK = {
  eyebrow: 'Built on',
  items: [
    { slug: 'django', name: 'Django', role: 'REST API' },
    { slug: 'postgresql', name: 'PostgreSQL', role: 'your data' },
    { slug: 'redis', name: 'Redis', role: 'broker + cache' },
    { slug: 'celery', name: 'Celery', role: 'check workers' },
    { slug: 'docker', name: 'Docker', role: 'one compose file' },
  ],
}

/* S3 — platform toolkit tabs */

export const TOOLKIT = {
  eyebrow: 'Complete monitoring toolkit',
  heading: 'One place to watch, diagnose and communicate.',
  // `panel` drives the split card: tags, a bold lead-in and the CTA that sits
  // on the cream half. `cards` still feeds the supporting list beneath it.
  panels: {
    Monitor: {
      title: 'Uptime',
      tags: ['Detect faster', 'Prevent outages', 'Own your history'],
      lead: 'Evidence, not a green light.',
      body: 'Every check is a row in your own Postgres — status code, response time, certificate expiry — kept for as long as you choose.',
      cta: { label: 'Explore uptime', to: '/#uptime' },
    },
    Diagnose: {
      title: 'APM',
      tags: ['Reduce MTTR', 'Rank by p95', 'Learn from it'],
      lead: 'Find the endpoint that got slow.',
      body: 'One record per request, rolled up per minute into p95, p99, error rate and Apdex, with every incident timed from detection to resolution.',
      cta: { label: 'Explore APM', to: '/#apm' },
    },
    Communicate: {
      title: 'Status pages',
      tags: ['Build trust', 'Public or private', 'Embed anywhere'],
      lead: 'A page users check before they open a ticket.',
      body: 'Pick which monitors appear, publish, and drop an SVG uptime badge into any README.',
      cta: { label: 'See status pages', to: '/#status-pages' },
    },
    Integrate: {
      title: 'Alerting',
      tags: ['Route alerts', 'Per-monitor rules', 'Instrument'],
      lead: 'The right people, the channel they already watch.',
      body: 'Email, Slack, Discord or your own webhook, chosen per monitor — plus an SDK for Django, FastAPI, Flask and Express.',
      cta: { label: 'Read the SDK docs', to: '/apm/doc' },
    },
  },
  tabs: {
    Monitor: {
      cards: [
        {
          accent: 'up',
          tag: 'Detect faster',
          title: 'Uptime checks',
          body: 'HTTP(S) on GET, POST, PUT, DELETE or HEAD, with custom headers and body. Assert on status code, a keyword in the response, or a response-time ceiling.',
          to: '/#uptime',
          cta: 'Explore uptime',
        },
        {
          accent: 'ssl',
          tag: 'Prevent outages',
          title: 'SSL tracking',
          body: 'Every check records certificate expiry, issuer and days remaining, so an expiring cert is a warning rather than an incident.',
          to: '/#uptime',
          cta: 'See SSL tracking',
        },
      ],
    },
    Diagnose: {
      cards: [
        {
          accent: 'info',
          tag: 'Reduce MTTR',
          title: 'APM',
          body: 'An SDK on your app reports every request. PingBEAT aggregates per endpoint: p95, p99, error rate, requests per minute and Apdex.',
          to: '/#apm',
          cta: 'Explore APM',
        },
        {
          accent: 'degraded',
          tag: 'Learn from it',
          title: 'Incident history',
          body: 'Status transitions open and close incidents on their own, with start time, duration and the error that caused them.',
          to: '/#incidents',
          cta: 'See incident history',
        },
      ],
    },
    Communicate: {
      cards: [
        {
          accent: 'brand',
          tag: 'Build trust',
          title: 'Status pages',
          body: 'Publish a page per audience, choosing which monitors appear. Public or private, with 90-day history and live incidents.',
          to: '/#status-pages',
          cta: 'See status pages',
        },
        {
          accent: 'up',
          tag: 'Show it off',
          title: 'SVG uptime badges',
          body: 'A badge endpoint renders 30-day uptime for any monitor published on a public page. Drop it into a README.',
          to: '/#status-pages',
          cta: 'See badges',
        },
      ],
    },
    Integrate: {
      cards: [
        {
          accent: 'degraded',
          tag: 'Route alerts',
          title: 'Alerting',
          body: 'Each monitor picks its own channel: email, a Slack webhook, a Discord webhook, or an endpoint of your own.',
          to: '/#integrate',
          cta: 'See alerting',
        },
        {
          accent: 'info',
          tag: 'Instrument',
          title: 'APM SDK',
          body: 'Middleware for Django, FastAPI, Flask and Express. Batches metrics and posts them to your own ingest endpoint with an application key.',
          to: '/apm/doc',
          cta: 'Read the SDK docs',
        },
      ],
    },
  },
}

/* S4 — deep-dive rows */

export const ROWS = [
  {
    id: 'uptime',
    eyebrow: 'Uptime',
    heading: 'Ninety days of evidence, not a green light.',
    body: 'Checks run from Celery workers on a 30-second dispatcher tick; each monitor is checked when its own interval has elapsed. Every result is a row you can query, not a counter that resets.',
    points: [
      'Per-monitor intervals from 30 seconds upward, with no per-check billing',
      'Assert on status code, response keyword, or a response-time ceiling',
      'Maintenance windows are excluded from uptime, so planned work is not an outage',
    ],
    cta: { label: 'Start monitoring', to: '/register' },
  },
  {
    id: 'apm',
    eyebrow: 'APM',
    heading: 'Find the endpoint that got slow.',
    body: 'Uptime tells you something broke. APM tells you which route, how often, and how badly. The SDK batches one record per request; PingBEAT rolls it up per minute and ranks endpoints by p95.',
    points: [
      'p95, p99, error rate, requests per minute and Apdex per endpoint',
      'Email alerts when an endpoint crosses your slow threshold',
      'Django, FastAPI, Flask and Express middleware, authenticated by an app key',
    ],
    cta: { label: 'Read the SDK docs', to: '/apm/doc' },
  },
  {
    id: 'status-pages',
    eyebrow: 'Status pages',
    heading: 'A page your users check before they open a ticket.',
    body: 'Pick the monitors a page shows and publish it. Visitors see current state, 90-day history and any open incident — without an account, and without seeing the rest of your infrastructure.',
    points: [
      'Public or private pages, each with its own monitor selection',
      '90-day history per component, built from the same check records',
      'SVG uptime badges for monitors on a public page',
    ],
    cta: { label: 'See a status page', to: '/#status-pages' },
  },
]

/* S5 — self-hosted comparison. Factual, and no competitor is named. */

export const COMPARE = {
  eyebrow: 'Self-hosted',
  heading: 'Your monitoring should not go down with someone else’s cloud.',
  columns: [
    {
      title: 'Hosted monitoring, typically',
      tone: 'muted',
      points: [
        'Priced per monitor, so coverage is a budget decision',
        'Your check history lives in someone else’s database',
        'Free tiers throttle how often a check may run',
        'Export and retention are whatever the plan allows',
      ],
    },
    {
      title: 'PingBEAT',
      tone: 'brand',
      points: [
        'Runs on your VPS or cluster from one compose file',
        'Check history is rows in your own PostgreSQL',
        'Intervals are a field on the monitor, not a plan tier',
        'Retention is a setting; the default prunes logs after 30 days',
      ],
    },
  ],
  benefits: [
    {
      accent: 'info',
      icon: 'database',
      title: 'Data ownership',
      body: 'Monitor definitions, check results, incidents and APM metrics are tables in a database you administer.',
    },
    {
      accent: 'brand',
      icon: 'server',
      title: 'Predictable cost',
      body: 'The cost of monitoring is the cost of the server it runs on. Adding a monitor does not change the bill.',
    },
    {
      accent: 'ssl',
      icon: 'code',
      title: 'Full control',
      body: 'Intervals, timeouts, assertions, retention and alert routing are all configuration, not plan features.',
    },
  ],
}

/* S6 — architecture. Taken from docker-compose.yml and config/celery.py. */

export const ARCHITECTURE = {
  eyebrow: 'Architecture',
  heading: 'Six services. Nothing you cannot inspect.',
  body: 'Celery Beat dispatches a check task every 30 seconds. Workers run the HTTP checks, write results to PostgreSQL and fire alerts. Django serves the API that the dashboard, status pages and badge endpoint read from.',
  compose: `services:
  postgres:   # check results, incidents, APM metrics
  redis:      # celery broker + response cache
  backend:    # django + DRF api
  celery:     # check workers, alert delivery
  celery-beat: # 30s dispatcher, apm rollups, log cleanup
  frontend:   # dashboard and status pages`,
}

/* S7 — resources. Only destinations that exist. */

export const RESOURCES = [
  {
    kind: 'Docs',
    title: 'Instrument an app with the APM SDK',
    body: 'Middleware setup for Django, FastAPI, Flask and Express, plus the ingest contract.',
    to: '/apm/doc',
  },
  {
    kind: 'Guide',
    title: 'Self-host PingBEAT',
    body: 'What the six services need, how to bring them up, and how to upgrade without losing history.',
    to: '/self-hosting',
  },
  {
    kind: 'Compare',
    title: 'PingBEAT against hosted monitoring',
    body: 'Feature-by-feature against UptimeRobot, Pingdom, Better Stack, Datadog and SigNoz.',
    to: '/compare',
  },
  {
    kind: 'Repo',
    title: 'Source on GitHub',
    body: 'Django and DRF on the backend, React and Vite on the front, Celery in between.',
    href: 'https://github.com/UttamKuma04/pingbeat',
  },
]

/* S8 — closing value band */

export const VALUE_BAND = {
  lines: ['Your servers.', 'Your uptime.'],
  sub: 'One compose file, one database, and every check result it has ever recorded.',
  tiles: [
    { accent: 'up', icon: 'clock', name: '30-second tick', body: 'Per-monitor intervals, dispatched by Celery Beat' },
    { accent: 'ssl', icon: 'lock', name: 'SSL tracking', body: 'Expiry, issuer and days remaining on every check' },
    { accent: 'info', icon: 'pulse', name: 'APM', body: 'p95, p99, error rate and Apdex per endpoint' },
    { accent: 'degraded', icon: 'clock', name: 'Incident history', body: 'Opened and resolved automatically, with duration' },
    { accent: 'brand', icon: 'globe', name: 'Status pages', body: 'Public or private, with 90-day history' },
    { accent: 'up', icon: 'badge', name: 'SVG badges', body: '30-day uptime for any README' },
  ],
}
