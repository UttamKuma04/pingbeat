import React from 'react'
import { Link } from 'react-router-dom'
import { cx, Eyebrow } from '../ui/primitives'
import { UptimeBars } from '../mocks'

/**
 * Split layout for /login and /register: form on the left, a small live mock
 * on the right so the first thing a new account sees is the product.
 *
 * Presentation only — both pages keep their own state, validation and API
 * calls exactly as they were.
 */

/** Shared input styling, so the two forms cannot drift apart. */
export const authField =
  'w-full rounded-md border border-line bg-surface-2 px-3.5 py-2.5 text-sm text-ink-0 ' +
  'placeholder:text-ink-3 transition-colors duration-[var(--t-hover)] ' +
  'focus:border-brand-600 focus:outline-none focus:ring-1 focus:ring-brand-600'

export const authLabel = 'mb-1.5 block text-sm font-medium text-ink-1'

export function AuthError({ children }) {
  if (!children) return null
  return (
    // role="alert" so a screen reader announces a failed sign-in attempt
    // rather than leaving the user to discover it.
    <div
      role="alert"
      className="mb-5 rounded-md border border-down/40 bg-down/10 px-3.5 py-3 text-sm text-down"
    >
      {children}
    </div>
  )
}

export function AuthSubmit({ loading, children, loadingLabel }) {
  return (
    <button
      type="submit"
      disabled={loading}
      className={cx(
        'w-full rounded-md bg-brand-600 px-4 py-2.5 text-sm font-semibold text-[#04130d]',
        'transition-colors duration-[var(--t-hover)] hover:bg-brand-500',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        'disabled:cursor-not-allowed disabled:opacity-50'
      )}
    >
      {loading ? loadingLabel : children}
    </button>
  )
}

export function AuthDivider() {
  return (
    <div className="my-6 flex items-center gap-3">
      <span className="h-px flex-1 bg-line" />
      <span className="font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-ink-3">or</span>
      <span className="h-px flex-1 bg-line" />
    </div>
  )
}

export default function AuthLayout({ eyebrow, title, lead, children, footer, asideCopy }) {
  return (
    <div className="flex min-h-screen bg-surface-0">
      {/* Form */}
      <div className="flex w-full flex-col px-6 py-10 lg:w-[46%] lg:px-12 xl:px-20">
        <Link to="/" className="inline-flex w-fit" aria-label="PingBEAT home">
          <img src="/logo-dark.svg" alt="PingBEAT" className="h-8 w-auto max-w-[8rem] object-contain" />
        </Link>

        <div className="flex flex-1 flex-col justify-center py-10">
          <div className="w-full max-w-sm">
            {eyebrow && <Eyebrow className="mb-4">{eyebrow}</Eyebrow>}
            <h1 className="text-display-md text-ink-0">{title}</h1>
            {lead && <p className="mt-3 text-sm leading-relaxed text-ink-2">{lead}</p>}
            <div className="mt-8">{children}</div>
          </div>
        </div>

        {footer && <div className="w-full max-w-sm text-sm text-ink-2">{footer}</div>}
      </div>

      {/* Aside: real product UI, not decoration. Hidden on small screens
          rather than stacked, so the form stays the whole viewport. */}
      <aside className="relative hidden border-l border-line bg-surface-1 lg:flex lg:w-[54%] lg:flex-col lg:justify-center lg:px-12 xl:px-16">
        <div className="grid-texture pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="relative w-full max-w-xl">
          <UptimeBars />
          <p className="mt-6 max-w-md leading-relaxed text-ink-1">{asideCopy}</p>
        </div>
      </aside>
    </div>
  )
}
