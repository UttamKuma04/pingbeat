/**
 * Deterministic fixtures for the product mocks.
 *
 * Every number on the marketing page comes from here. Two reasons it is
 * seeded rather than Math.random():
 *
 *   1. The mocks must render identically on the server-free static shell, on
 *      hydration, and in a screenshot diff. A random walk would make every
 *      build look like a visual regression.
 *   2. Per the honesty rules, this is clearly sample data shaped like real
 *      PingBEAT output — never a customer's real metrics.
 *
 * Shapes mirror the API: MonitorLog, Incident, ApiMetricSummary.
 */

/** mulberry32 — small, fast, good enough distribution for fixture data. */
export function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/* ──────────────────────────────────────────────────────────────────────────
 * 90 days of uptime history
 * ────────────────────────────────────────────────────────────────────────── */

// Days (counting back from today) that carry an incident. Fixed rather than
// sampled so the tooltip copy and the summary percentage always agree.
const INCIDENT_DAYS = {
  7: { uptime: 97.4, incidents: 1, state: 'degraded' },
  23: { uptime: 91.8, incidents: 2, state: 'down' },
  24: { uptime: 99.1, incidents: 1, state: 'degraded' },
  51: { uptime: 98.6, incidents: 1, state: 'degraded' },
  68: { uptime: 94.2, incidents: 1, state: 'down' },
}

export function buildUptimeDays(count = 90) {
  const random = rng(20260410)
  const days = []
  for (let back = count - 1; back >= 0; back--) {
    const date = new Date()
    date.setHours(0, 0, 0, 0)
    date.setDate(date.getDate() - back)

    const incident = INCIDENT_DAYS[back]
    days.push(
      incident
        ? { date, ...incident }
        : {
            date,
            // 99.93–100.00, so the strip has texture without looking noisy.
            uptime: Math.round((99.93 + random() * 0.07) * 100) / 100,
            incidents: 0,
            state: 'up',
          }
    )
  }
  return days
}

export function overallUptime(days) {
  const total = days.reduce((sum, d) => sum + d.uptime, 0)
  return Math.round((total / days.length) * 100) / 100
}

/* ──────────────────────────────────────────────────────────────────────────
 * 24h of response time (p50 / p95), one point per 30 minutes
 * ────────────────────────────────────────────────────────────────────────── */

export function buildResponseSeries(points = 48) {
  const random = rng(760314)
  const p50 = []
  const p95 = []

  for (let i = 0; i < points; i++) {
    const hour = (i / points) * 24
    // A gentle diurnal curve: quietest around 04:00, busiest around 16:00.
    const load = 1 + 0.32 * Math.sin(((hour - 4) / 24) * Math.PI * 2)
    const base = 96 * load + (random() - 0.5) * 16

    // One sustained slow window, so the chart has something worth hovering.
    const inSpike = i >= 30 && i <= 34
    const spike = inSpike ? 180 * (1 - Math.abs(i - 32) / 3) : 0

    p50.push(Math.round(base + spike * 0.45))
    p95.push(Math.round(base * 1.95 + 24 + random() * 22 + spike))
  }
  return { p50, p95 }
}

/* ──────────────────────────────────────────────────────────────────────────
 * Monitors — the table rows in the hero dashboard
 * ────────────────────────────────────────────────────────────────────────── */

export const MONITORS = [
  {
    id: 1,
    name: 'Marketing site',
    url: 'https://pingbeat.in',
    method: 'GET',
    interval: 60,
    status: 'up',
    responseMs: 128,
    lastCheck: '12s ago',
    sslDays: 71,
    uptime: 99.99,
  },
  {
    id: 2,
    name: 'Public API',
    url: 'https://api.pingbeat.in/api/health/',
    method: 'GET',
    interval: 30,
    status: 'up',
    responseMs: 86,
    lastCheck: '8s ago',
    sslDays: 71,
    uptime: 99.98,
  },
  {
    id: 3,
    name: 'Checkout webhook',
    url: 'https://shop.example.com/hooks/pay',
    method: 'POST',
    interval: 60,
    status: 'degraded',
    responseMs: 1840,
    lastCheck: '21s ago',
    sslDays: 42,
    uptime: 99.41,
  },
  {
    id: 4,
    name: 'Docs',
    url: 'https://docs.example.com',
    method: 'GET',
    interval: 300,
    status: 'up',
    responseMs: 203,
    lastCheck: '2m ago',
    sslDays: 11, // drives the SSL warning state
    uptime: 99.96,
  },
  {
    id: 5,
    name: 'Staging API',
    url: 'https://staging.example.com/healthz',
    method: 'HEAD',
    interval: 300,
    status: 'paused',
    responseMs: null,
    lastCheck: 'paused',
    sslDays: 64,
    uptime: 99.2,
  },
]

/** 24h sparkline per monitor row. Short, deterministic, shaped by status. */
export function buildSparkline(monitorId, points = 24) {
  const random = rng(4100 + monitorId * 97)
  const monitor = MONITORS.find((m) => m.id === monitorId)
  const base = monitor?.responseMs ?? 150
  return Array.from({ length: points }, (_, i) => {
    const wobble = (random() - 0.5) * base * 0.5
    const bump = monitor?.status === 'degraded' && i > points - 6 ? base * 0.8 : 0
    return Math.max(8, Math.round(base + wobble + bump))
  })
}

/* ──────────────────────────────────────────────────────────────────────────
 * Incident timeline — detected → alerted → acknowledged → resolved
 * ────────────────────────────────────────────────────────────────────────── */

export const INCIDENT = {
  monitor: 'Checkout webhook',
  reason: 'Response time 1840ms exceeded the 1000ms assertion',
  durationLabel: '11m 42s',
  events: [
    {
      at: '14:02:08',
      label: 'Detected',
      detail: 'Assertion failed — assert_max_response_time_ms = 1000',
      state: 'down',
    },
    {
      at: '14:02:09',
      label: 'Alert sent',
      detail: 'Slack · #ops-alerts',
      state: 'down',
    },
    {
      at: '14:04:51',
      label: 'Acknowledged',
      detail: 'Incident opened, duration clock running',
      state: 'degraded',
    },
    {
      at: '14:13:50',
      label: 'Resolved',
      detail: 'Two consecutive passing checks — resolved_at written',
      state: 'up',
    },
  ],
}

/* ──────────────────────────────────────────────────────────────────────────
 * APM — ApiMetricSummary rows, ranked by p95.
 *
 * Flat per-endpoint rows, which is what the APM pipeline actually stores.
 * There is no span tree in the data model, so there is no waterfall to draw.
 * ────────────────────────────────────────────────────────────────────────── */

export const ENDPOINTS = [
  { method: 'POST', path: '/api/orders/', rpm: 412, p95: 940, p99: 1620, errorRate: 2.1, apdex: 0.81 },
  { method: 'GET', path: '/api/orders/{id}/', rpm: 1284, p95: 310, p99: 580, errorRate: 0.2, apdex: 0.97 },
  { method: 'GET', path: '/api/products/', rpm: 2106, p95: 182, p99: 340, errorRate: 0.0, apdex: 0.99 },
  { method: 'POST', path: '/api/auth/login/', rpm: 96, p95: 164, p99: 290, errorRate: 1.4, apdex: 0.98 },
  { method: 'GET', path: '/api/cart/', rpm: 884, p95: 98, p99: 210, errorRate: 0.1, apdex: 0.99 },
]

/* ──────────────────────────────────────────────────────────────────────────
 * Status page preview + SSL card
 * ────────────────────────────────────────────────────────────────────────── */

export const STATUS_PAGE = {
  title: 'Example Inc. Status',
  slug: 'example-inc',
  components: [
    { name: 'Website', status: 'up', uptime: 99.99 },
    { name: 'API', status: 'up', uptime: 99.98 },
    { name: 'Checkout', status: 'degraded', uptime: 99.41 },
    { name: 'Docs', status: 'up', uptime: 99.96 },
  ],
}

export const CERTIFICATE = {
  host: 'docs.example.com',
  issuer: "Let's Encrypt",
  daysRemaining: 11,
  expires: 'Apr 29, 2026',
}
