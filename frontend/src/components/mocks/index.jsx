import React, { useEffect, useRef, useState } from 'react'
import { cx, Icon, MetricTile, StatusDot, StatusLabel, Tag } from '../ui/primitives'
import {
  buildResponseSeries,
  buildSparkline,
  buildUptimeDays,
  CERTIFICATE,
  ENDPOINTS,
  INCIDENT,
  MONITORS,
  overallUptime,
  STATUS_PAGE,
} from '../../data/demo/seed'

/**
 * Coded product mocks — this is what the marketing page shows instead of
 * abstract artwork. Every one of them renders its final state as plain
 * SVG/HTML on first paint (no JS needed to be legible), then layers
 * interactivity on top, so they cannot block LCP and crawlers see real markup.
 *
 * All data comes from ../../data/demo/seed.js: deterministic, clearly sample
 * data, never presented as a customer's real metrics.
 */

/* ──────────────────────────────────────────────────────────────────────────
 * Shared: run an animation only once, when the element first scrolls in.
 * ────────────────────────────────────────────────────────────────────────── */

function useInView(options) {
  const ref = useRef(null)
  const [seen, setSeen] = useState(false)

  useEffect(() => {
    const node = ref.current
    if (!node || seen) return
    if (typeof IntersectionObserver === 'undefined') {
      setSeen(true)
      return
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setSeen(true)
        observer.disconnect()
      }
    }, { threshold: 0.25, ...options })
    observer.observe(node)
    return () => observer.disconnect()
  }, [seen, options])

  return [ref, seen]
}

const dayLabel = (date) =>
  date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

const Panel = ({ children, className, ...rest }) => (
  <div className={cx('rounded-lg border border-line bg-surface-2', className)} {...rest}>
    {children}
  </div>
)

const PanelHead = ({ children, className }) => (
  <div className={cx('flex items-center justify-between gap-4 border-b border-line px-4 py-3', className)}>
    {children}
  </div>
)

const PanelTitle = ({ children }) => (
  <span className="font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-ink-2">{children}</span>
)

/* ──────────────────────────────────────────────────────────────────────────
 * UptimeBars — 90 days, hover tooltip, overall % on the right
 * ────────────────────────────────────────────────────────────────────────── */

const DAYS = buildUptimeDays(90)
const DAYS_UPTIME = overallUptime(DAYS)

const BAR_COLOR = {
  up: 'bg-up',
  degraded: 'bg-degraded',
  down: 'bg-down',
}

export function UptimeBars({ days = DAYS, className, compact = false }) {
  const [hovered, setHovered] = useState(null)
  const [ref, inView] = useInView()
  const active = hovered === null ? null : days[hovered]

  const incidentDays = days.filter((d) => d.incidents > 0).length

  return (
    <Panel className={className}>
      <PanelHead>
        <div>
          <PanelTitle>Uptime · last {days.length} days</PanelTitle>
          <p className="mt-1.5 font-mono text-2xl tabular text-ink-0">{DAYS_UPTIME}%</p>
        </div>
        <StatusLabel status="up" pulse>
          Live
        </StatusLabel>
      </PanelHead>

      <div className="px-4 py-4">
        <div
          ref={ref}
          className="relative"
          onMouseLeave={() => setHovered(null)}
          role="img"
          aria-label={`Uptime for the last ${days.length} days: ${DAYS_UPTIME}% overall, with incidents on ${incidentDays} days.`}
        >
          <div className={cx('flex items-end gap-[2px]', compact ? 'h-8' : 'h-11')}>
            {days.map((day, i) => (
              // A span, not a button: these are hover targets inside a
              // role="img" whose aria-label already summarises the strip.
              // As buttons they were 90 aria-hidden, tabIndex=-1 controls
              // with no accessible name - noise in the accessibility tree
              // that an audit correctly flags.
              <span
                key={i}
                aria-hidden="true"
                onMouseEnter={() => setHovered(i)}
                className="relative h-full flex-1 min-w-[2px]"
              >
                <span
                  className={cx(
                    'absolute bottom-0 left-0 w-full rounded-[1px] transition-opacity duration-[var(--t-hover)]',
                    BAR_COLOR[day.state],
                    hovered !== null && hovered !== i && 'opacity-40',
                    inView && 'bar-rise'
                  )}
                  style={{
                    // Floor of 34% so a bad day is still a visible bar rather
                    // than a sliver you cannot hover.
                    height: `${34 + (day.uptime / 100) * 66}%`,
                    animationDelay: inView ? `${i * 5}ms` : undefined,
                  }}
                />
              </span>
            ))}
          </div>

          {active && (
            <div
              className="pointer-events-none absolute -top-2 z-10 -translate-y-full rounded-md border border-line-strong bg-surface-3 px-3 py-2 shadow-menu"
              style={{
                left: `${(hovered / (days.length - 1)) * 100}%`,
                transform: `translate(-${(hovered / (days.length - 1)) * 100}%, -100%)`,
              }}
            >
              <p className="font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-ink-2">
                {dayLabel(active.date)}
              </p>
              <p className="mt-1 font-mono text-sm tabular text-ink-0">{active.uptime}% uptime</p>
              <p className="mt-0.5 text-xs text-ink-2">
                {active.incidents === 0
                  ? 'No incidents'
                  : `${active.incidents} incident${active.incidents > 1 ? 's' : ''}`}
              </p>
            </div>
          )}
        </div>

        <div className="mt-2.5 flex items-center justify-between font-mono text-[0.6875rem] text-ink-3">
          <span>{days.length} days ago</span>
          <span>Today</span>
        </div>
      </div>
    </Panel>
  )
}

/* ──────────────────────────────────────────────────────────────────────────
 * ResponseTimeChart — p50/p95 over 24h, hand-rolled SVG, hover crosshair
 * ────────────────────────────────────────────────────────────────────────── */

const SERIES = buildResponseSeries(48)

const CHART_W = 720
const CHART_H = 220
const PAD = { top: 16, right: 16, bottom: 26, left: 44 }

export function ResponseTimeChart({ className }) {
  const [hovered, setHovered] = useState(null)
  const [ref, inView] = useInView()
  const svgRef = useRef(null)

  const { p50, p95 } = SERIES
  const max = Math.ceil(Math.max(...p95) / 100) * 100
  const innerW = CHART_W - PAD.left - PAD.right
  const innerH = CHART_H - PAD.top - PAD.bottom

  const x = (i) => PAD.left + (i / (p50.length - 1)) * innerW
  const y = (v) => PAD.top + innerH - (v / max) * innerH
  const path = (series) => series.map((v, i) => `${i ? 'L' : 'M'}${x(i)} ${y(v)}`).join(' ')
  const area = `${path(p95)} L${x(p95.length - 1)} ${y(0)} L${x(0)} ${y(0)} Z`

  const ticks = [0, max / 2, max]
  const hourLabels = [0, 6, 12, 18, 24]

  const onMove = (event) => {
    const rect = svgRef.current?.getBoundingClientRect()
    if (!rect) return
    const ratio = (event.clientX - rect.left) / rect.width
    const i = Math.round(((ratio * CHART_W - PAD.left) / innerW) * (p50.length - 1))
    setHovered(i >= 0 && i < p50.length ? i : null)
  }

  const hour = hovered === null ? null : ((hovered / p50.length) * 24).toFixed(0).padStart(2, '0')

  return (
    <Panel className={className}>
      <PanelHead>
        <PanelTitle>Response time · 24h</PanelTitle>
        <div className="flex items-center gap-4 font-mono text-[0.6875rem] uppercase tracking-[0.1em]">
          <span className="flex items-center gap-1.5 text-ink-2">
            <span className="h-0.5 w-3 rounded-full bg-brand-500" aria-hidden="true" />
            p50
          </span>
          <span className="flex items-center gap-1.5 text-ink-2">
            <span className="h-0.5 w-3 rounded-full bg-info" aria-hidden="true" />
            p95
          </span>
        </div>
      </PanelHead>

      <div ref={ref} className="px-2 py-3">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${CHART_W} ${CHART_H}`}
          className="w-full"
          onMouseMove={onMove}
          onMouseLeave={() => setHovered(null)}
          role="img"
          aria-label={`Response time over 24 hours. p50 around ${Math.round(p50.reduce((a, b) => a + b, 0) / p50.length)}ms, p95 peaking at ${Math.max(...p95)}ms during a slow window near 16:00.`}
        >
          {/* Gridlines and y-axis */}
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={PAD.left}
                x2={CHART_W - PAD.right}
                y1={y(t)}
                y2={y(t)}
                stroke="var(--border)"
                strokeWidth="1"
              />
              <text
                x={PAD.left - 8}
                y={y(t) + 4}
                textAnchor="end"
                fontSize="11"
                fontFamily="Geist Mono Variable, monospace"
                fill="var(--fg-3)"
              >
                {t}
              </text>
            </g>
          ))}

          {/* x-axis hours */}
          {hourLabels.map((h) => (
            <text
              key={h}
              x={PAD.left + (h / 24) * innerW}
              y={CHART_H - 6}
              textAnchor={h === 0 ? 'start' : h === 24 ? 'end' : 'middle'}
              fontSize="11"
              fontFamily="Geist Mono Variable, monospace"
              fill="var(--fg-3)"
            >
              {String(h).padStart(2, '0')}:00
            </text>
          ))}

          <defs>
            <linearGradient id="pb-p95-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--info)" stopOpacity="0.18" />
              <stop offset="100%" stopColor="var(--info)" stopOpacity="0" />
            </linearGradient>
          </defs>

          <path d={area} fill="url(#pb-p95-fill)" />

          {/* The two series. `--dash` drives the one-shot draw-in. */}
          <path
            d={path(p95)}
            fill="none"
            stroke="var(--info)"
            strokeWidth="1.5"
            strokeLinejoin="round"
            className={inView ? 'line-draw' : undefined}
            style={{ '--dash': 2400 }}
          />
          <path
            d={path(p50)}
            fill="none"
            stroke="var(--brand-500)"
            strokeWidth="1.5"
            strokeLinejoin="round"
            className={inView ? 'line-draw' : undefined}
            style={{ '--dash': 2400 }}
          />

          {hovered !== null && (
            <g>
              <line
                x1={x(hovered)}
                x2={x(hovered)}
                y1={PAD.top}
                y2={PAD.top + innerH}
                stroke="var(--border-strong)"
                strokeWidth="1"
              />
              <circle cx={x(hovered)} cy={y(p95[hovered])} r="3.5" fill="var(--info)" />
              <circle cx={x(hovered)} cy={y(p50[hovered])} r="3.5" fill="var(--brand-500)" />
            </g>
          )}
        </svg>

        <div className="flex min-h-[2.25rem] items-center gap-5 px-3 font-mono text-xs tabular">
          {hovered === null ? (
            <span className="text-ink-3">Hover the chart for a reading</span>
          ) : (
            <>
              <span className="text-ink-2">{hour}:00</span>
              <span className="text-brand-400">p50 {p50[hovered]}ms</span>
              <span className="text-info">p95 {p95[hovered]}ms</span>
            </>
          )}
        </div>
      </div>
    </Panel>
  )
}

/* ──────────────────────────────────────────────────────────────────────────
 * Sparkline — 24h of response time inside a table row
 * ────────────────────────────────────────────────────────────────────────── */

function Sparkline({ monitorId, tone = 'var(--up)' }) {
  const values = buildSparkline(monitorId)
  const max = Math.max(...values)
  const min = Math.min(...values)
  const span = max - min || 1
  const d = values
    .map((v, i) => `${i ? 'L' : 'M'}${(i / (values.length - 1)) * 64} ${20 - ((v - min) / span) * 18}`)
    .join(' ')
  return (
    <svg viewBox="0 0 64 20" className="h-5 w-16" aria-hidden="true">
      <path d={d} fill="none" stroke={tone} strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  )
}

/* ──────────────────────────────────────────────────────────────────────────
 * MonitorTable — the shape of the real monitors list
 * ────────────────────────────────────────────────────────────────────────── */

const SPARK_TONE = {
  up: 'var(--up)',
  degraded: 'var(--degraded)',
  down: 'var(--down)',
  paused: 'var(--fg-3)',
}

export function MonitorTable({ className, live = true, rows = MONITORS, compact = false }) {
  // One row flips down and recovers on a timer, so the table demonstrates
  // that the product watches state rather than renders a snapshot.
  const [flipped, setFlipped] = useState(false)

  const columns = compact
    ? ['Monitor', 'Interval', 'Status', 'Last check']
    : ['Monitor', 'Type', 'Interval', 'Status', 'Last check', '24h', 'SSL']

  useEffect(() => {
    if (!live) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    let timeout
    const cycle = (down) => {
      setFlipped(down)
      timeout = setTimeout(() => cycle(!down), down ? 4200 : 7000)
    }
    timeout = setTimeout(() => cycle(true), 5000)
    return () => clearTimeout(timeout)
  }, [live])

  return (
    <Panel className={cx('overflow-hidden', className)}>
      <PanelHead>
        <PanelTitle>Monitors</PanelTitle>
        <span className="font-mono text-[0.6875rem] text-ink-3">{rows.length} active</span>
      </PanelHead>

      <div className="overflow-x-auto">
        <table
          className={cx('w-full border-collapse text-left', compact ? 'min-w-[30rem]' : 'min-w-[40rem]')}
        >
          <thead>
            <tr className="border-b border-line">
              {columns.map((h) => (
                <th
                  key={h}
                  scope="col"
                  className="px-4 py-2 font-mono text-[0.6875rem] font-medium uppercase tracking-[0.1em] text-ink-3"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((monitor) => {
              // Row 2 is the one that flips.
              const status = flipped && monitor.id === 2 ? 'down' : monitor.status
              return (
                <tr
                  key={monitor.id}
                  className="border-b border-line last:border-0 transition-colors duration-[var(--t-hover)] hover:bg-surface-3"
                >
                  <td className="max-w-[18rem] px-4 py-3">
                    <p className="text-sm font-medium text-ink-0">{monitor.name}</p>
                    {/* truncate, not wrap: a three-line URL turns every row
                        into a paragraph and wrecks the table's rhythm. */}
                    <p className="mt-0.5 truncate font-mono text-xs text-ink-3">{monitor.url}</p>
                  </td>
                  {!compact && (
                    <td className="px-4 py-3">
                      <Tag>{monitor.method}</Tag>
                    </td>
                  )}
                  <td className="px-4 py-3 font-mono text-xs tabular text-ink-2">{monitor.interval}s</td>
                  <td className="px-4 py-3">
                    <StatusLabel status={status} pulse={status === 'up'}>
                      <span className="capitalize">{status}</span>
                    </StatusLabel>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs tabular text-ink-2">
                    {status === 'down' ? 'just now' : monitor.lastCheck}
                  </td>
                  {!compact && (
                    <>
                      <td className="px-4 py-3">
                        <Sparkline monitorId={monitor.id} tone={SPARK_TONE[status]} />
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cx(
                            'font-mono text-xs tabular',
                            monitor.sslDays <= 14 ? 'text-degraded' : 'text-ink-2'
                          )}
                        >
                          {monitor.sslDays}d
                        </span>
                      </td>
                    </>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}

/* ──────────────────────────────────────────────────────────────────────────
 * IncidentTimeline
 * ────────────────────────────────────────────────────────────────────────── */

const EVENT_RING = {
  up: 'border-up',
  degraded: 'border-degraded',
  down: 'border-down',
}

export function IncidentTimeline({ className, incident = INCIDENT }) {
  return (
    <Panel className={className}>
      <PanelHead>
        <div>
          <PanelTitle>Incident · resolved</PanelTitle>
          <p className="mt-1.5 text-sm font-medium text-ink-0">{incident.monitor}</p>
        </div>
        <div className="text-right">
          <p className="font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-ink-3">Duration</p>
          <p className="mt-1 font-mono text-sm tabular text-ink-0">{incident.durationLabel}</p>
        </div>
      </PanelHead>

      <ol className="px-4 py-4">
        {incident.events.map((event, i) => {
          const last = i === incident.events.length - 1
          return (
            <li key={event.at} className="relative flex gap-4 pb-5 last:pb-0">
              {!last && (
                <span
                  className="absolute left-[5px] top-4 h-full w-px bg-line"
                  aria-hidden="true"
                />
              )}
              <span
                className={cx(
                  'relative z-10 mt-1 h-[11px] w-[11px] shrink-0 rounded-full border-2 bg-surface-2',
                  EVENT_RING[event.state]
                )}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-sm font-medium text-ink-0">{event.label}</span>
                  <span className="font-mono text-xs tabular text-ink-3">{event.at}</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-ink-2">{event.detail}</p>
              </div>
            </li>
          )
        })}
      </ol>
    </Panel>
  )
}

/* ──────────────────────────────────────────────────────────────────────────
 * StatusPagePreview
 * ────────────────────────────────────────────────────────────────────────── */

export function StatusPagePreview({ className, page = STATUS_PAGE }) {
  const allUp = page.components.every((c) => c.status === 'up')

  return (
    <Panel className={cx('overflow-hidden', className)}>
      {/* Browser chrome, so it reads as a page your customers open. */}
      <div className="flex items-center gap-2 border-b border-line bg-surface-1 px-3 py-2">
        <span className="flex gap-1.5" aria-hidden="true">
          <span className="h-2 w-2 rounded-full bg-line-strong" />
          <span className="h-2 w-2 rounded-full bg-line-strong" />
          <span className="h-2 w-2 rounded-full bg-line-strong" />
        </span>
        <span className="ml-2 truncate rounded-sm bg-surface-2 px-2 py-1 font-mono text-[0.6875rem] text-ink-3">
          pingbeat.in/status/{page.slug}
        </span>
      </div>

      <div className="px-4 py-4">
        <p className="text-sm font-semibold text-ink-0">{page.title}</p>

        <div
          className={cx(
            'mt-3 flex items-center gap-2.5 rounded-md border px-3 py-2.5',
            allUp ? 'border-up/40 bg-up/10' : 'border-degraded/40 bg-degraded/10'
          )}
        >
          <StatusDot status={allUp ? 'up' : 'degraded'} pulse />
          <span className={cx('text-sm font-medium', allUp ? 'text-up' : 'text-degraded')}>
            {allUp ? 'All systems operational' : 'Degraded performance'}
          </span>
        </div>

        <ul className="mt-3 divide-y divide-line">
          {page.components.map((component) => (
            <li key={component.name} className="flex items-center justify-between gap-4 py-2.5">
              <span className="text-sm text-ink-1">{component.name}</span>
              <span className="flex items-center gap-3">
                {/* 30-day strip, scaled down. Same colors as the big one. */}
                <span className="hidden gap-[1px] sm:flex" aria-hidden="true">
                  {Array.from({ length: 30 }, (_, i) => (
                    <span
                      key={i}
                      className={cx(
                        'h-3.5 w-[3px] rounded-[1px] opacity-80',
                        component.status === 'degraded' && (i === 22 || i === 23)
                          ? 'bg-degraded'
                          : 'bg-up'
                      )}
                    />
                  ))}
                </span>
                <span className="font-mono text-xs tabular text-ink-2">{component.uptime}%</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  )
}

/* ──────────────────────────────────────────────────────────────────────────
 * SSLCard — warning state at 14 days or fewer
 * ────────────────────────────────────────────────────────────────────────── */

export function SSLCard({ className, cert = CERTIFICATE }) {
  const warning = cert.daysRemaining <= 14
  // 90-day cert life is the Let's Encrypt default; the bar shows how much
  // of that window is left.
  const pct = Math.max(0, Math.min(100, (cert.daysRemaining / 90) * 100))

  return (
    <Panel className={className}>
      <PanelHead>
        <PanelTitle>SSL certificate</PanelTitle>
        <Icon name="lock" className={cx('h-4 w-4', warning ? 'text-degraded' : 'text-ink-2')} />
      </PanelHead>

      <div className="px-4 py-4">
        <p className="font-mono text-sm text-ink-0 break-anywhere">{cert.host}</p>
        <p className="mt-1 text-xs text-ink-2">Issued by {cert.issuer}</p>

        <div className="mt-4 flex items-baseline gap-2">
          <span
            className={cx('font-mono text-2xl tabular', warning ? 'text-degraded' : 'text-ink-0')}
          >
            {cert.daysRemaining}
          </span>
          <span className="text-sm text-ink-2">days remaining</span>
        </div>

        <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-surface-3">
          <div
            className={cx('h-full rounded-full', warning ? 'bg-degraded' : 'bg-up')}
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="mt-3 flex items-center justify-between text-xs">
          <span className="text-ink-3">Expires {cert.expires}</span>
          {warning && (
            <span className="flex items-center gap-1.5 font-medium text-degraded">
              <StatusDot status="degraded" />
              Renew soon
            </span>
          )}
        </div>
      </div>
    </Panel>
  )
}

/* ──────────────────────────────────────────────────────────────────────────
 * EndpointBreakdown — what APM actually stores.
 *
 * Replaces the plan's TraceWaterfall: ApiMetric holds one flat row per
 * request (endpoint, method, status, duration), not a parent/child span tree,
 * so there is no waterfall to draw without inventing a feature.
 * ────────────────────────────────────────────────────────────────────────── */

export function EndpointBreakdown({ className, endpoints = ENDPOINTS }) {
  const slowest = Math.max(...endpoints.map((e) => e.p95))

  return (
    <Panel className={cx('overflow-hidden', className)}>
      <PanelHead>
        <PanelTitle>Endpoints by p95 · 1h</PanelTitle>
        <span className="font-mono text-[0.6875rem] text-ink-3">apdex 0.95</span>
      </PanelHead>

      <ul className="px-4 py-3">
        {endpoints.map((endpoint) => {
          const slow = endpoint.p95 > 500
          return (
            <li key={endpoint.path} className="py-2.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="flex min-w-0 items-baseline gap-2">
                  <span
                    className={cx(
                      'shrink-0 font-mono text-[0.625rem] uppercase tracking-wider',
                      endpoint.method === 'POST' ? 'text-info' : 'text-ink-3'
                    )}
                  >
                    {endpoint.method}
                  </span>
                  <span className="truncate font-mono text-xs text-ink-1">{endpoint.path}</span>
                </span>
                <span
                  className={cx('shrink-0 font-mono text-xs tabular', slow ? 'text-degraded' : 'text-ink-2')}
                >
                  {endpoint.p95}ms
                </span>
              </div>

              <div className="mt-1.5 flex items-center gap-3">
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface-3">
                  <div
                    className={cx('h-full rounded-full', slow ? 'bg-degraded' : 'bg-info')}
                    style={{ width: `${(endpoint.p95 / slowest) * 100}%` }}
                  />
                </div>
                <span className="shrink-0 font-mono text-[0.6875rem] tabular text-ink-3">
                  {endpoint.rpm}/min
                </span>
                <span
                  className={cx(
                    'shrink-0 font-mono text-[0.6875rem] tabular',
                    endpoint.errorRate >= 1 ? 'text-down' : 'text-ink-3'
                  )}
                >
                  {endpoint.errorRate}% err
                </span>
              </div>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

/* ──────────────────────────────────────────────────────────────────────────
 * AlertRouting — monitor → rule → channel. Only the four channels that exist.
 * ────────────────────────────────────────────────────────────────────────── */

const CHANNELS = [
  { name: 'Email', detail: 'per-monitor recipients' },
  { name: 'Slack', detail: 'incoming webhook' },
  { name: 'Discord', detail: 'channel webhook' },
  { name: 'Webhook', detail: 'your own endpoint' },
]

export function AlertRouting({ className }) {
  return (
    <Panel className={className}>
      <PanelHead>
        <PanelTitle>Alert routing</PanelTitle>
      </PanelHead>

      <div className="px-4 py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="rounded-md border border-line bg-surface-1 px-3 py-2.5">
            <p className="font-mono text-[0.625rem] uppercase tracking-[0.1em] text-ink-3">Monitor</p>
            <p className="mt-1 text-sm text-ink-0">Public API</p>
          </div>

          <Icon name="arrows" className="h-4 w-4 shrink-0 rotate-90 text-ink-3 sm:rotate-0" />

          <div className="rounded-md border border-line bg-surface-1 px-3 py-2.5">
            <p className="font-mono text-[0.625rem] uppercase tracking-[0.1em] text-ink-3">Rule</p>
            <p className="mt-1 font-mono text-xs text-ink-1">status != 200 · 2 checks</p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          {CHANNELS.map((channel) => (
            <div
              key={channel.name}
              className="rounded-md border border-line bg-surface-1 px-3 py-2.5"
            >
              <p className="flex items-center gap-2 text-sm text-ink-0">
                <Icon name="bell" className="h-3.5 w-3.5 text-brand-400" />
                {channel.name}
              </p>
              <p className="mt-1 font-mono text-[0.6875rem] text-ink-3">{channel.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  )
}

/* ──────────────────────────────────────────────────────────────────────────
 * HeroDashboard — a framed app window composing several of the above
 * ────────────────────────────────────────────────────────────────────────── */

const SIDEBAR = ['Monitors', 'Incidents', 'APM', 'Status pages', 'Logs', 'Settings']

export function HeroDashboard({ className }) {
  return (
    <div
      className={cx(
        'overflow-hidden rounded-lg border border-line-strong bg-surface-1',
        className
      )}
      aria-label="Example PingBEAT dashboard showing five monitors, one degraded, with a 24-hour response time chart. Sample data."
      role="img"
    >
      {/* Window chrome */}
      <div className="flex items-center gap-2 border-b border-line bg-surface-0 px-3 py-2.5">
        <span className="flex gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
          <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
          <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
        </span>
        <span className="ml-2 flex-1 truncate rounded-sm bg-surface-2 px-2.5 py-1 font-mono text-[0.6875rem] text-ink-3">
          app.pingbeat.in/dashboard
        </span>
      </div>

      <div className="flex">
        {/* Sidebar — decorative at this size, hidden from assistive tech */}
        <nav
          className="hidden w-36 shrink-0 border-r border-line px-2 py-3 lg:block"
          aria-hidden="true"
        >
          {SIDEBAR.map((item, i) => (
            <span
              key={item}
              className={cx(
                'mb-0.5 block rounded-sm px-2.5 py-1.5 text-xs',
                i === 0 ? 'bg-surface-3 font-medium text-ink-0' : 'text-ink-2'
              )}
            >
              {item}
            </span>
          ))}
        </nav>

        <div className="min-w-0 flex-1 p-3">
          <div className="mb-3 grid grid-cols-3 gap-2">
            <MetricTile label="Uptime 30d" value="99.94" unit="%" delta="+0.03 vs prev" deltaTone="good" />
            <MetricTile label="Avg response" value="128" unit="ms" delta="−14ms" deltaTone="good" />
            <MetricTile label="Open incidents" value="1" delta="checkout webhook" deltaTone="bad" />
          </div>

          <MonitorTable className="mb-3" compact />
          <ResponseTimeChart />
        </div>
      </div>
    </div>
  )
}
