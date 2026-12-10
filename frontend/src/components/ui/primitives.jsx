import React, { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

/**
 * The marketing design system. Small, hand-rolled, no component library —
 * shadcn/MUI defaults are a large part of what makes a site look templated.
 *
 * Everything here reads colors, radii and easing from the tokens in
 * src/styles/tokens.css via the Tailwind theme, so these components work
 * unchanged inside a `.theme-light` subtree (public status pages).
 */

export const cx = (...parts) => parts.filter(Boolean).join(' ')

/* ──────────────────────────────────────────────────────────────────────────
 * Button
 * ────────────────────────────────────────────────────────────────────────── */

/*
 * Pills, as measured on the reference: primary is a saturated green fill with
 * near-black text; secondary is a low-alpha wash of the foreground colour on
 * the same shape, rather than an outline.
 *
 * `onCream` variants exist because whole sections sit on --cream, where the
 * dark-surface versions would be invisible.
 */
const BUTTON_VARIANTS = {
  // Near-black label on emerald rather than white: white-on-emerald-600 is
  // 3.2:1, which fails AA for a button label at this size.
  primary: 'bg-brand-500 text-[#04130d] font-medium hover:bg-brand-400 border border-transparent',
  secondary: 'border border-transparent bg-ink-0/10 text-ink-0 hover:bg-ink-0/20',
  outline: 'border border-line-strong text-ink-0 hover:bg-surface-3 hover:border-ink-3',
  ghost: 'border border-transparent text-ink-1 hover:text-ink-0 hover:bg-surface-2',
  onCream: 'bg-on-cream text-cream font-medium hover:bg-on-cream/85 border border-transparent',
  onCreamSoft:
    'border border-on-cream/15 bg-on-cream/[0.06] text-on-cream hover:bg-on-cream/[0.14] hover:border-on-cream/30',
}

// Generous horizontal padding, which is what makes a pill read as a pill
// rather than a rounded rectangle.
const BUTTON_SIZES = {
  sm: 'h-9 px-4 text-sm',
  md: 'h-11 px-6 text-sm',
  lg: 'h-14 px-8 text-base',
}

/**
 * Renders as <Link> for internal paths, <a> for external/anchor hrefs, and
 * <button> otherwise, so a call site never has to pick the element itself.
 */
export function Button({
  variant = 'primary',
  size = 'md',
  to,
  href,
  className,
  children,
  ...rest
}) {
  const classes = cx(
    'inline-flex items-center justify-center gap-2 rounded-pill whitespace-nowrap',
    'transition-colors duration-[var(--t-hover)] ease-out',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
    'disabled:opacity-40 disabled:pointer-events-none',
    BUTTON_VARIANTS[variant],
    BUTTON_SIZES[size],
    className
  )

  if (to) {
    return (
      <Link to={to} className={classes} {...rest}>
        {children}
      </Link>
    )
  }
  if (href) {
    const external = href.startsWith('http')
    return (
      <a
        href={href}
        className={classes}
        {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
        {...rest}
      >
        {children}
      </a>
    )
  }
  return (
    <button type="button" className={classes} {...rest}>
      {children}
    </button>
  )
}

/** Text link with an arrow that nudges 2px on hover. */
export function ArrowLink({ to, href, children, className }) {
  const classes = cx(
    'group inline-flex items-center gap-1.5 text-sm font-medium text-brand-400',
    'hover:text-brand-500 transition-colors duration-[var(--t-hover)]',
    className
  )
  const inner = (
    <>
      {children}
      <span
        aria-hidden="true"
        className="transition-transform duration-[var(--t-hover)] ease-out group-hover:translate-x-0.5"
      >
        →
      </span>
    </>
  )
  if (href) {
    return (
      <a href={href} className={classes} target="_blank" rel="noreferrer">
        {inner}
      </a>
    )
  }
  return (
    <Link to={to} className={classes}>
      {inner}
    </Link>
  )
}

/* ──────────────────────────────────────────────────────────────────────────
 * Labels
 * ────────────────────────────────────────────────────────────────────────── */

/**
 * Mono uppercase category label. `dot` leads with a live status dot; `square`
 * leads with a small filled square, the marker the reference uses on every
 * section eyebrow.
 */
export function Eyebrow({ children, dot, square = false, className }) {
  return (
    <p className={cx('flex items-center gap-2 font-mono text-eyebrow uppercase text-ink-2', className)}>
      {dot && <StatusDot status={dot} pulse />}
      {!dot && square && (
        <span className="h-2 w-2 shrink-0 bg-brand-500" aria-hidden="true" />
      )}
      {children}
    </p>
  )
}

/**
 * Accent palette for cards.
 *
 * Each entry is the data colour its subject already uses elsewhere in the
 * product, so a violet card means SSL and a blue card means latency. Nothing
 * is tinted purely to break up the page — on a monitoring site a red or amber
 * card reads as an incident, so neither is used decoratively.
 */
export const ACCENTS = {
  brand: { rgb: 'var(--brand-500-rgb)', text: 'text-brand-400', border: 'border-brand-600/40' },
  up: { rgb: 'var(--up-rgb)', text: 'text-up', border: 'border-up/40' },
  info: { rgb: 'var(--info-rgb)', text: 'text-info', border: 'border-info/40' },
  ssl: { rgb: 'var(--ssl-rgb)', text: 'text-ssl', border: 'border-ssl/40' },
  degraded: { rgb: 'var(--degraded-rgb)', text: 'text-degraded', border: 'border-degraded/40' },
}

/** Small bordered mono label — card outcome tags like REDUCE MTTR. */
export function Tag({ children, tone = 'default', accent, className }) {
  const tones = {
    default: 'border-line-strong text-ink-2',
    brand: 'border-brand-600/50 text-brand-400 bg-brand-950/40',
  }
  const a = accent && ACCENTS[accent]
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-sm border px-2 py-1',
        'font-mono text-[0.6875rem] uppercase tracking-[0.1em] leading-none',
        a ? cx(a.border, a.text) : tones[tone],
        className
      )}
      style={a ? { backgroundColor: `rgb(${a.rgb} / 0.08)` } : undefined}
    >
      {children}
    </span>
  )
}

/**
 * Small generated figure that sits in a card's corner. Deterministic from the
 * seed, drawn in the card's accent — consistent geometric system rather than
 * stock art, and different per card so a grid does not read as one block.
 */
export function CardMark({ accent = 'brand', seed = 0, className }) {
  const rgb = ACCENTS[accent]?.rgb ?? ACCENTS.brand.rgb
  const bars = Array.from({ length: 7 }, (_, i) => 6 + ((i * 5 + seed * 11) % 18))
  return (
    <svg viewBox="0 0 54 24" className={cx('h-6 w-14', className)} aria-hidden="true">
      {bars.map((h, i) => (
        <rect
          key={i}
          x={i * 8}
          y={24 - h}
          width="4"
          height={h}
          rx="1"
          fill={`rgb(${rgb} / ${0.3 + ((i + seed) % 4) * 0.2})`}
        />
      ))}
    </svg>
  )
}

/**
 * Wrapper that staggers its children in.
 *
 * Deliberately not gated on IntersectionObserver. The scroll-triggered variant
 * was both unverifiable here (observers created at mount never recomputed once
 * the grid was scrolled to) and the wrong effect to want: "the same fade-up
 * scroll-reveal on every element" is on the brief's list of tells, and it is
 * what the old Reveal component did to four whole pages.
 *
 * Staggering on mount gives the effect where it is actually seen — the cards
 * in the first viewport on load, and the toolkit cards each time you switch
 * tabs, since switching remounts them. Cards further down have finished long
 * before you reach them, which costs nothing and cannot silently fail.
 *
 * The hover state on .card-accent is what carries interaction the rest of the
 * time, and that needs no JavaScript at all.
 */
export function CardGrid({ children, className, step = 70 }) {
  return (
    <div className={className}>
      {React.Children.map(children, (child, i) =>
        React.isValidElement(child)
          ? React.cloneElement(child, {
              className: cx(child.props.className, 'card-in'),
              style: { ...child.props.style, animationDelay: `${i * step}ms` },
            })
          : child
      )}
    </div>
  )
}

/* ──────────────────────────────────────────────────────────────────────────
 * StatusDot — status is never conveyed by color alone; every call site pairs
 * this with a text label or an accessible name.
 * ────────────────────────────────────────────────────────────────────────── */

const STATUS_COLOR = {
  up: 'bg-up',
  degraded: 'bg-degraded',
  down: 'bg-down',
  paused: 'bg-ink-3',
}

export function StatusDot({ status = 'up', pulse = false, size = 'sm', className }) {
  const px = size === 'lg' ? 'h-2.5 w-2.5' : 'h-2 w-2'
  return (
    <span className={cx('relative inline-flex shrink-0', px, className)} aria-hidden="true">
      {pulse && status !== 'paused' && (
        <span
          className={cx('absolute inset-0 rounded-full animate-status-pulse', STATUS_COLOR[status])}
        />
      )}
      <span className={cx('relative inline-flex rounded-full', px, STATUS_COLOR[status])} />
    </span>
  )
}

/** Dot plus word, for places where the status is the content. */
export function StatusLabel({ status = 'up', children, pulse = false, className }) {
  const text = {
    up: 'text-up',
    degraded: 'text-degraded',
    down: 'text-down',
    paused: 'text-ink-2',
  }
  return (
    <span className={cx('inline-flex items-center gap-2 text-sm font-medium', text[status], className)}>
      <StatusDot status={status} pulse={pulse} />
      {children ?? status}
    </span>
  )
}

/* ──────────────────────────────────────────────────────────────────────────
 * Card
 * ────────────────────────────────────────────────────────────────────────── */

export function Card({
  tag,
  title,
  children,
  footer,
  accent,
  mark = true,
  seed = 0,
  interactive = false,
  className,
  style,
}) {
  const a = accent && ACCENTS[accent]
  return (
    <div
      className={cx(
        'flex flex-col overflow-hidden rounded-lg border border-line bg-surface-2 p-5',
        a && 'card-accent',
        interactive && 'hover:border-line-strong hover:bg-surface-3',
        !a && 'transition-colors duration-[var(--t-hover)] ease-out',
        className
      )}
      // Drives the corner wash and the top hairline in index.css.
      style={a ? { '--accent-rgb': a.rgb, ...style } : style}
    >
      <div className="mb-3 flex items-start justify-between gap-4">
        {tag ? (
          typeof tag === 'string' ? (
            <Tag accent={accent}>{tag}</Tag>
          ) : (
            tag
          )
        ) : (
          <span />
        )}
        {a && mark && <CardMark accent={accent} seed={seed} className="-mr-1 -mt-1 shrink-0" />}
      </div>
      {title && <h3 className="text-heading text-ink-0">{title}</h3>}
      {children && <div className="mt-2 text-sm leading-relaxed text-ink-1">{children}</div>}
      {footer && <div className="mt-4 pt-1">{footer}</div>}
    </div>
  )
}

/* ──────────────────────────────────────────────────────────────────────────
 * Section — container, rhythm, and the optional eyebrow/heading/lead block
 * ────────────────────────────────────────────────────────────────────────── */

export function Section({
  id,
  alt = false,
  cream = false,
  eyebrow,
  heading,
  lead,
  children,
  className,
  headerClassName,
  bordered = true,
}) {
  return (
    <section
      id={id}
      className={cx(
        'py-16 lg:py-section',
        // Cream is a second ground rather than a tint — the whole section
        // flips, text included, which is what gives the page its rhythm.
        cream && 'bg-cream text-on-cream',
        !cream && alt && 'bg-surface-1',
        !cream && bordered && alt && 'border-y border-line',
        className
      )}
    >
      <div className="mx-auto w-full max-w-container px-6 lg:px-8">
        {(eyebrow || heading || lead) && (
          <div className={cx('mb-10 lg:mb-14', headerClassName)}>
            {eyebrow && (
              <Eyebrow className={cx('mb-4', cream && 'text-on-cream-2')} square>
                {eyebrow}
              </Eyebrow>
            )}
            {heading && (
              <h2
                className={cx(
                  'max-w-3xl text-display-lg text-balance',
                  cream ? 'text-on-cream' : 'text-ink-0'
                )}
              >
                {heading}
              </h2>
            )}
            {lead && (
              <p
                className={cx(
                  'mt-4 max-w-2xl text-body-lg',
                  cream ? 'text-on-cream-2' : 'text-ink-1'
                )}
              >
                {lead}
              </p>
            )}
          </div>
        )}
        {children}
      </div>
    </section>
  )
}

/* ──────────────────────────────────────────────────────────────────────────
 * Tabs — roving tabindex, arrow keys, Home/End. WAI-ARIA tabs pattern.
 * ────────────────────────────────────────────────────────────────────────── */

export function Tabs({ tabs, children, className }) {
  const [active, setActive] = useState(0)
  const refs = useRef([])
  const baseId = useId()

  const onKeyDown = (event) => {
    const last = tabs.length - 1
    let next = null
    if (event.key === 'ArrowRight') next = active === last ? 0 : active + 1
    else if (event.key === 'ArrowLeft') next = active === 0 ? last : active - 1
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = last
    if (next === null) return
    event.preventDefault()
    setActive(next)
    refs.current[next]?.focus()
  }

  return (
    <div className={className}>
      {/*
        Notch tabs. The bar is a lighter strip; the active tab is a panel-
        coloured pill with rounded top corners that sits proud of it, so the
        pair reads as a folder tab rather than an underline.
      */}
      <div
        role="tablist"
        aria-label="Platform capabilities"
        onKeyDown={onKeyDown}
        className="flex gap-1 overflow-x-auto rounded-t-lg bg-surface-2/60 px-1 pt-1"
      >
        {tabs.map((tab, i) => {
          const selected = i === active
          return (
            <button
              key={tab}
              ref={(node) => (refs.current[i] = node)}
              role="tab"
              id={`${baseId}-tab-${i}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${i}`}
              // Roving tabindex: only the selected tab is in the tab order;
              // arrow keys move between them.
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(i)}
              className={cx(
                'relative shrink-0 rounded-t-lg px-5 py-3.5 text-sm font-medium',
                'transition-colors duration-[var(--t-hover)]',
                selected
                  ? 'bg-surface-0 text-ink-0'
                  : 'text-ink-2 hover:bg-surface-2 hover:text-ink-1'
              )}
            >
              {tab}
            </button>
          )
        })}
      </div>

      {tabs.map((tab, i) => (
        <div
          key={tab}
          role="tabpanel"
          id={`${baseId}-panel-${i}`}
          aria-labelledby={`${baseId}-tab-${i}`}
          hidden={i !== active}
          tabIndex={0}
          className={cx(
            'rounded-b-lg bg-surface-0 p-6 focus-visible:outline-none lg:p-8',
            i === active && 'animate-tab-in'
          )}
        >
          {i === active && children(tab, i)}
        </div>
      ))}
    </div>
  )
}

/* ──────────────────────────────────────────────────────────────────────────
 * CodeBlock
 * ────────────────────────────────────────────────────────────────────────── */

/**
 * Minimal, deliberately dumb highlighting: comments, strings, and a small set
 * of shell/yaml keywords. A full highlighter is ~40 KB for four snippets.
 */
function highlight(line, lang) {
  if (lang === 'shell') {
    if (line.trimStart().startsWith('#')) return <span className="text-ink-3">{line}</span>
    const match = line.match(/^(\s*\$\s*)(\S+)(.*)$/)
    if (match) {
      return (
        <>
          <span className="select-none text-ink-3">{match[1]}</span>
          <span className="text-brand-400">{match[2]}</span>
          <span className="text-ink-1">{match[3]}</span>
        </>
      )
    }
  }
  if (lang === 'yaml') {
    if (line.trimStart().startsWith('#')) return <span className="text-ink-3">{line}</span>
    const match = line.match(/^(\s*)([\w.-]+)(:)(.*)$/)
    if (match) {
      return (
        <>
          {match[1]}
          <span className="text-brand-400">{match[2]}</span>
          <span className="text-ink-2">{match[3]}</span>
          <span className="text-ink-1">{match[4]}</span>
        </>
      )
    }
  }
  return <span className="text-ink-1">{line}</span>
}

export function CodeBlock({ code, lang = 'shell', filename, className, compact = false }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef(null)

  useEffect(() => () => clearTimeout(timer.current), [])

  const copy = useCallback(() => {
    navigator.clipboard?.writeText(code).then(
      () => {
        setCopied(true)
        clearTimeout(timer.current)
        timer.current = setTimeout(() => setCopied(false), 1600)
      },
      () => {} // clipboard denied (insecure context, permissions) — stay silent
    )
  }, [code])

  return (
    <div className={cx('overflow-hidden rounded-md border border-line bg-surface-2', className)}>
      {filename && (
        <div className="flex items-center justify-between border-b border-line px-3 py-2">
          <span className="font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-ink-2">
            {filename}
          </span>
        </div>
      )}
      <div className="relative">
        <pre
          className={cx(
            'overflow-x-auto font-mono text-[0.8125rem] leading-relaxed',
            compact ? 'px-3 py-2.5' : 'px-4 py-3.5',
            'pr-14'
          )}
        >
          <code>
            {code.split('\n').map((line, i) => (
              <div key={i}>{highlight(line, lang) ?? ' '}</div>
            ))}
          </code>
        </pre>
        <button
          type="button"
          onClick={copy}
          className={cx(
            'absolute right-2 top-2 rounded-sm border border-line px-2 py-1',
            'font-mono text-[0.6875rem] uppercase tracking-[0.1em]',
            'transition-colors duration-[var(--t-hover)]',
            copied ? 'border-brand-600 text-brand-400' : 'text-ink-2 hover:border-line-strong hover:text-ink-0'
          )}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  )
}

/* ──────────────────────────────────────────────────────────────────────────
 * MetricTile
 * ────────────────────────────────────────────────────────────────────────── */

export function MetricTile({ label, value, unit, delta, deltaTone = 'neutral', children, className }) {
  const deltaClass = {
    good: 'text-up',
    bad: 'text-down',
    neutral: 'text-ink-2',
  }[deltaTone]

  return (
    <div className={cx('rounded-md border border-line bg-surface-2 p-4', className)}>
      <p className="font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-ink-2">{label}</p>
      <p className="mt-2 flex items-baseline gap-1 font-mono text-metric tabular text-ink-0">
        {value}
        {unit && <span className="text-base font-normal text-ink-2">{unit}</span>}
      </p>
      {delta && <p className={cx('mt-1 font-mono text-xs tabular', deltaClass)}>{delta}</p>}
      {children && <div className="mt-3">{children}</div>}
    </div>
  )
}

/* ──────────────────────────────────────────────────────────────────────────
 * Icon — one small hand-drawn set at a consistent 1.5px stroke. No emoji.
 * ────────────────────────────────────────────────────────────────────────── */

const ICON_PATHS = {
  check: 'M4 12.5 9 17.5 20 6.5',
  shield: 'M12 3 4.5 6v6c0 4.2 3 7.6 7.5 9 4.5-1.4 7.5-4.8 7.5-9V6L12 3Z',
  pulse: 'M3 12h4l2.5-7 5 14L17 12h4',
  bell: 'M18 15V10a6 6 0 1 0-12 0v5l-2 2.5h16L18 15ZM9.5 20.5a2.5 2.5 0 0 0 5 0',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 0c-3 3-3 15 0 18m0-18c3 3 3 15 0 18M3.5 9h17m-17 6h17',
  server: 'M3.5 4.5h17v5h-17v-5Zm0 10h17v5h-17v-5ZM7 7h.01M7 17h.01',
  lock: 'M6.5 10.5V8a5.5 5.5 0 0 1 11 0v2.5M5 10.5h14v9H5v-9Z',
  code: 'm9 7-5 5 5 5m6-10 5 5-5 5',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4.5V12l3 2',
  database: 'M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3Zm8 3v12c0 1.7-3.6 3-8 3s-8-1.3-8-3V6m16 6c0 1.7-3.6 3-8 3s-8-1.3-8-3',
  arrows: 'M4 8h13l-3-3m3 3-3 3M20 16H7l3-3m-3 3 3 3',
  badge: 'M12 3 4 6v5.5c0 4 3.2 7.4 8 9.5 4.8-2.1 8-5.5 8-9.5V6l-8-3Zm-3 8.5 2 2 4-4.5',
}

export function Icon({ name, className = 'h-5 w-5' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={ICON_PATHS[name] ?? ICON_PATHS.pulse} />
    </svg>
  )
}

/** Mono check row used in the deep-dive feature lists. Never an emoji. */
export function CheckItem({ children }) {
  return (
    <li className="flex gap-3 text-sm leading-relaxed text-ink-1">
      <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
      <span>{children}</span>
    </li>
  )
}
