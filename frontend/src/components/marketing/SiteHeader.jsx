import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, cx, Eyebrow, Tag } from '../ui/primitives'
import {
  CTA,
  HEADER_NAV,
  PRODUCT_FEATURED,
  PRODUCT_MENU,
  RESOURCES_MENU,
  USE_CASES_MENU,
} from '../../data/nav'

/**
 * Dense top nav with mega menus.
 *
 * Opens on hover-intent (150ms, so crossing the bar on the way elsewhere does
 * not flash a panel open) and on click or keyboard. Escape closes and returns
 * focus to the trigger. Mobile is a full-screen sheet with accordions and the
 * CTAs pinned to the bottom.
 */

const HOVER_INTENT_MS = 150

const MENUS = {
  product: { columns: PRODUCT_MENU, featured: PRODUCT_FEATURED },
  useCases: { columns: USE_CASES_MENU },
  resources: { items: RESOURCES_MENU },
}

/* ── A single link inside a menu: bold name + one-line descriptor ───────── */

function MenuLink({ item, onNavigate }) {
  const content = (
    <>
      <span className="block text-sm font-medium text-ink-0 group-hover:text-brand-400">
        {item.label}
      </span>
      <span className="mt-0.5 block text-xs leading-snug text-ink-2">{item.desc}</span>
    </>
  )
  const className =
    'group block rounded-md px-3 py-2.5 transition-colors duration-[var(--t-hover)] hover:bg-surface-3'

  if (item.href) {
    return (
      <a href={item.href} target="_blank" rel="noreferrer" className={className} onClick={onNavigate}>
        {content}
      </a>
    )
  }
  return (
    <Link to={item.to} className={className} onClick={onNavigate}>
      {content}
    </Link>
  )
}

/* ── Desktop mega-menu panel ─────────────────────────────────────────────── */

function MegaPanel({ config, onNavigate }) {
  if (config.items) {
    return (
      <div className="w-[22rem] p-2">
        {config.items.map((item) => (
          <MenuLink key={item.label} item={item} onNavigate={onNavigate} />
        ))}
      </div>
    )
  }

  return (
    <div className={cx('flex gap-2 p-3', config.featured ? 'w-[56rem]' : 'w-[46rem]')}>
      {config.columns.map((column) => (
        <div key={column.heading} className="flex-1">
          <Eyebrow className="px-3 pb-2 pt-1.5">{column.heading}</Eyebrow>
          {column.items.map((item) => (
            <MenuLink key={item.label} item={item} onNavigate={onNavigate} />
          ))}
        </div>
      ))}

      {config.featured && (
        <div className="w-[16rem] shrink-0 rounded-md border border-line bg-surface-1 p-4">
          <Tag tone="brand">{config.featured.tag}</Tag>
          <p className="mt-3 text-sm font-medium text-ink-0">{config.featured.title}</p>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-2">{config.featured.body}</p>
          <code className="mt-3 block overflow-x-auto rounded-sm border border-line bg-surface-0 px-2.5 py-2 font-mono text-[0.6875rem] text-brand-400">
            $ {config.featured.command}
          </code>
          <Link
            to={config.featured.to}
            onClick={onNavigate}
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-brand-400 hover:text-brand-500"
          >
            {config.featured.cta}
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      )}
    </div>
  )
}

/* ── Mobile accordion section ────────────────────────────────────────────── */

function MobileSection({ label, config, onNavigate }) {
  const [open, setOpen] = useState(false)
  const items = config.items ?? config.columns.flatMap((c) => c.items)

  return (
    <div className="border-b border-line">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-1 py-4 text-left text-base font-medium text-ink-0"
      >
        {label}
        <span
          aria-hidden="true"
          className={cx(
            'text-ink-2 transition-transform duration-[var(--t-hover)]',
            open && 'rotate-180'
          )}
        >
          ⌄
        </span>
      </button>
      {open && (
        <div className="pb-3">
          {items.map((item) => (
            <MenuLink key={item.label} item={item} onNavigate={onNavigate} />
          ))}
        </div>
      )}
    </div>
  )
}

/* ── Header ──────────────────────────────────────────────────────────────── */

export default function SiteHeader() {
  const [openMenu, setOpenMenu] = useState(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [authed, setAuthed] = useState(false)

  const hoverTimer = useRef(null)
  const triggerRefs = useRef({})
  const navRef = useRef(null)

  // Read once on mount rather than during render: the header is rendered
  // inside pages that are also reachable while logged in.
  useEffect(() => {
    setAuthed(!!localStorage.getItem('access_token'))
  }, [])

  // The bar goes from transparent over the hero to a bordered, blurred bar
  // after 8px. Passive listener; no layout read beyond scrollY.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [mobileOpen])

  const closeMenu = useCallback(
    (refocus) => {
      clearTimeout(hoverTimer.current)
      setOpenMenu((current) => {
        if (refocus && current) triggerRefs.current[current]?.focus()
        return null
      })
    },
    []
  )

  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== 'Escape') return
      if (mobileOpen) setMobileOpen(false)
      else closeMenu(true)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [mobileOpen, closeMenu])

  // Clicking anywhere outside the nav closes an open panel.
  useEffect(() => {
    if (!openMenu) return
    const onPointerDown = (event) => {
      if (!navRef.current?.contains(event.target)) closeMenu(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [openMenu, closeMenu])

  useEffect(() => () => clearTimeout(hoverTimer.current), [])

  const openWithIntent = (key) => {
    clearTimeout(hoverTimer.current)
    hoverTimer.current = setTimeout(() => setOpenMenu(key), HOVER_INTENT_MS)
  }

  const cancelIntent = () => {
    clearTimeout(hoverTimer.current)
    hoverTimer.current = setTimeout(() => setOpenMenu(null), HOVER_INTENT_MS)
  }

  const onNavigate = () => {
    closeMenu(false)
    setMobileOpen(false)
  }

  return (
    <header
      className={cx(
        'sticky top-0 z-50 transition-colors duration-[var(--t-menu)]',
        scrolled || openMenu
          ? 'border-b border-line bg-surface-0/85 backdrop-blur-md'
          : 'border-b border-transparent'
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-container items-center gap-6 px-6 lg:px-8">
        <Link to="/" className="shrink-0" aria-label="PingBEAT home">
          <img src="/logo-dark.svg" alt="PingBEAT" className="h-8 w-auto max-w-[8rem] object-contain" />
        </Link>

        {/* ── Desktop nav ── */}
        <nav ref={navRef} className="hidden flex-1 items-center gap-1 lg:flex" aria-label="Main">
          {HEADER_NAV.map((entry) => {
            if (!entry.menu) {
              return (
                <Link
                  key={entry.label}
                  to={entry.to}
                  className="rounded-md px-3 py-2 text-sm text-ink-1 transition-colors duration-[var(--t-hover)] hover:text-ink-0"
                >
                  {entry.label}
                </Link>
              )
            }

            const isOpen = openMenu === entry.menu
            return (
              <div
                key={entry.label}
                className="relative"
                onMouseEnter={() => openWithIntent(entry.menu)}
                onMouseLeave={cancelIntent}
              >
                <button
                  type="button"
                  ref={(node) => (triggerRefs.current[entry.menu] = node)}
                  aria-expanded={isOpen}
                  aria-haspopup="true"
                  onClick={() => {
                    clearTimeout(hoverTimer.current)
                    setOpenMenu(isOpen ? null : entry.menu)
                  }}
                  className={cx(
                    'flex items-center gap-1.5 rounded-md px-3 py-2 text-sm',
                    'transition-colors duration-[var(--t-hover)]',
                    isOpen ? 'text-ink-0' : 'text-ink-1 hover:text-ink-0'
                  )}
                >
                  {entry.label}
                  <span
                    aria-hidden="true"
                    className={cx(
                      'text-[0.625rem] text-ink-3 transition-transform duration-[var(--t-hover)]',
                      isOpen && 'rotate-180'
                    )}
                  >
                    ▾
                  </span>
                </button>

                {isOpen && (
                  <div
                    className="absolute left-0 top-full z-50 animate-menu-in pt-2"
                    onMouseEnter={() => clearTimeout(hoverTimer.current)}
                  >
                    <div className="overflow-hidden rounded-lg border border-line-strong bg-surface-2 shadow-menu">
                      <MegaPanel config={MENUS[entry.menu]} onNavigate={onNavigate} />
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </nav>

        {/* ── Right-hand CTAs ── */}
        <div className="ml-auto flex shrink-0 items-center gap-2 lg:ml-0">
          {authed ? (
            <Button to="/dashboard" size="sm">
              Go to dashboard
            </Button>
          ) : (
            <>
              <Link
                to="/login"
                className="hidden rounded-md px-3 py-2 text-sm text-ink-1 transition-colors duration-[var(--t-hover)] hover:text-ink-0 sm:block"
              >
                Log in
              </Link>
              <Button variant="secondary" size="sm" to={CTA.secondary.to} className="hidden sm:inline-flex">
                {CTA.secondary.label}
              </Button>
              <Button size="sm" to={CTA.primary.to}>
                {CTA.primary.label}
              </Button>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            aria-expanded={mobileOpen}
            className="ml-1 rounded-md p-2 text-ink-1 hover:text-ink-0 lg:hidden"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>

      {/* ── Mobile sheet ── */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-surface-0 lg:hidden">
          <div className="flex h-16 shrink-0 items-center justify-between px-6">
            <img src="/logo-dark.svg" alt="PingBEAT" className="h-8 w-auto max-w-[8rem] object-contain" />
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="rounded-md p-2 text-ink-1 hover:text-ink-0"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path d="m6 6 12 12M18 6 6 18" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-5 pb-4" aria-label="Mobile">
            {HEADER_NAV.map((entry) =>
              entry.menu ? (
                <MobileSection
                  key={entry.label}
                  label={entry.label}
                  config={MENUS[entry.menu]}
                  onNavigate={onNavigate}
                />
              ) : (
                <Link
                  key={entry.label}
                  to={entry.to}
                  onClick={onNavigate}
                  className="block border-b border-line px-1 py-4 text-base font-medium text-ink-0"
                >
                  {entry.label}
                </Link>
              )
            )}
          </nav>

          <div className="shrink-0 border-t border-line px-5 py-4">
            {authed ? (
              <Button to="/dashboard" size="lg" className="w-full" onClick={onNavigate}>
                Go to dashboard
              </Button>
            ) : (
              <div className="flex flex-col gap-2">
                <Button to={CTA.primary.to} size="lg" className="w-full" onClick={onNavigate}>
                  {CTA.primary.label}
                </Button>
                <Button
                  to={CTA.secondary.to}
                  variant="secondary"
                  size="lg"
                  className="w-full"
                  onClick={onNavigate}
                >
                  {CTA.secondary.label}
                </Button>
                <Link
                  to="/login"
                  onClick={onNavigate}
                  className="py-2 text-center text-sm text-ink-2 hover:text-ink-0"
                >
                  Log in
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
