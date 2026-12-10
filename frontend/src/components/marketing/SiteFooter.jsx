import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, cx, StatusDot } from '../ui/primitives'
import { CTA, FOOTER_COLUMNS, GITHUB_URL } from '../../data/nav'

/**
 * Heavy footer: a closing value statement with both CTAs, four link columns,
 * then a legal row carrying a live status dot.
 *
 * The status dot is the one place the marketing site talks to the API. It
 * fails closed — if the request errors, times out, or the component unmounts
 * first, the dot stays in its neutral "unknown" state and the label just
 * reads "Status", rather than claiming everything is fine.
 */

// Which public status page the footer dot reflects. Change this (or point it
// at a build-time env var) once PingBEAT dogfoods a page of its own.
const STATUS_SLUG = import.meta.env.VITE_PUBLIC_STATUS_SLUG || 'pingbeat'
const STATUS_TIMEOUT_MS = 4000

function LiveStatus() {
  const [state, setState] = useState('unknown')

  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), STATUS_TIMEOUT_MS)

    fetch(`/api/public-status/${STATUS_SLUG}/`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((data) => {
        // Monitors the owner paused are not evidence either way, and a monitor
        // with no logs yet reports is_up: null — neither should be read as a
        // failure. If nothing is left to judge by, say so instead of guessing.
        const judged = (data?.monitors ?? []).filter(
          (m) => m.is_active !== false && m.is_up !== null && m.is_up !== undefined
        )
        if (!judged.length) return setState('unknown')
        setState(judged.every((m) => m.is_up) ? 'up' : 'degraded')
      })
      .catch(() => setState('unknown')) // network error, 404, abort — all unknown
      .finally(() => clearTimeout(timer))

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [])

  // Unknown renders as plain text, not a link: if the status page did not
  // answer, there is no reason to believe /status/<slug> will resolve either.
  if (state === 'unknown') {
    return (
      <span className="inline-flex items-center gap-2 text-xs text-ink-3">
        <StatusDot status="paused" />
        Status unavailable
      </span>
    )
  }

  return (
    <Link
      to={`/status/${STATUS_SLUG}`}
      className="inline-flex items-center gap-2 text-xs text-ink-2 transition-colors duration-[var(--t-hover)] hover:text-ink-0"
    >
      <StatusDot status={state} pulse={state === 'up'} />
      {state === 'up' ? 'All systems operational' : 'Degraded performance'}
    </Link>
  )
}

function FooterLink({ item }) {
  const className =
    'text-sm text-ink-2 transition-colors duration-[var(--t-hover)] hover:text-ink-0'
  if (item.href) {
    return (
      <a href={item.href} target="_blank" rel="noreferrer" className={className}>
        {item.label}
      </a>
    )
  }
  return (
    <Link to={item.to} className={className}>
      {item.label}
    </Link>
  )
}

export default function SiteFooter({ className }) {
  return (
    <footer className={cx('border-t border-line bg-surface-0', className)}>
      <div className="mx-auto w-full max-w-container px-6 lg:px-8">
        {/* Closing statement + CTAs */}
        <div className="flex flex-col gap-6 border-b border-line py-12 md:flex-row md:items-center md:justify-between">
          <p className="max-w-md text-display-md text-balance text-ink-0">
            Start with one monitor. Scale to hundreds.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button to={CTA.primary.to}>{CTA.primary.label}</Button>
            <Button to={CTA.secondary.to} variant="secondary">
              {CTA.secondary.label}
            </Button>
          </div>
        </div>

        {/* Link columns */}
        <div className="grid grid-cols-2 gap-8 py-12 md:grid-cols-4">
          {FOOTER_COLUMNS.map((column) => (
            <div key={column.heading}>
              <h2 className="font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-ink-3">
                {column.heading}
              </h2>
              <ul className="mt-4 space-y-2.5">
                {column.items.map((item) => (
                  <li key={item.label}>
                    <FooterLink item={item} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Legal row */}
        <div className="flex flex-col gap-4 border-t border-line py-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-ink-3">
            © {new Date().getFullYear()} PingBEAT · Self-hosted monitoring
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <LiveStatus />
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              aria-label="PingBEAT on GitHub"
              className="text-ink-2 transition-colors duration-[var(--t-hover)] hover:text-ink-0"
            >
              <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden="true">
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.4 7.4 0 0 1 2-.27c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
              </svg>
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
