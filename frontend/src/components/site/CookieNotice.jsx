import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { MEASUREMENT_ID, startAnalytics, stopAnalytics } from '../../googleAnalytics'
import { saveConsent, useConsent } from '../../utils/consent'
import { NEEDED, PERFORMANCE } from '../../utils/cookieList'
import './cookies.css'

function CookieNotice() {
  const consent = useConsent()
  const { pathname } = useLocation()
  // A status page belongs to a customer, and its visitors aren't ours to count.
  const theirs = pathname.startsWith('/status/')

  useEffect(() => {
    if (consent === 'yes' && !theirs) startAnalytics()
    else stopAnalytics()
  }, [consent, theirs])

  // The cookies page has the same buttons in it.
  if (!MEASUREMENT_ID || consent || theirs || pathname === '/cookies') return null
  return <CookieBar />
}

function CookieBar() {
  const [performance, setPerformance] = useState(false)
  const [open, setOpen] = useState(false)
  const bar = useRef(null)
  const save = () => saveConsent(performance ? 'yes' : 'no')

  // The page leaves this much room at the bottom, so nothing is stuck underneath.
  useLayoutEffect(() => {
    const root = document.documentElement
    const watch = new ResizeObserver(() => root.style.setProperty('--ck-h', `${bar.current?.offsetHeight || 0}px`))
    watch.observe(bar.current)
    return () => {
      watch.disconnect()
      root.style.removeProperty('--ck-h')
    }
  }, [])

  return (
    <section className="ck" ref={bar} aria-labelledby="ck-title">
      <div className="ck-main">
        <div className="ck-say">
          <h2 id="ck-title">This website uses cookies</h2>
          <p>
            Some keep the site working. The others show us which pages people read, and we only set those if you
            agree. <Link to="/cookies">Read more</Link>
          </p>
          <div className="ck-switches">
            <Switch label="Strictly necessary" checked disabled />
            <Switch label="Performance" checked={performance} onChange={setPerformance} />
          </div>
        </div>
        <CookieButtons>
          <button type="button" aria-expanded={open} aria-controls="ck-details" onClick={() => setOpen(!open)}>
            {open ? 'Hide details' : 'Show details'}
          </button>
        </CookieButtons>
        <button type="button" className="ck-close" aria-label="Close and keep the switches as they are" onClick={save}>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2" /></svg>
        </button>
      </div>
      <div className="ck-details" id="ck-details" hidden={!open}>
        <Group title="Strictly necessary" note="The site can’t work without these, so they’re always on." rows={NEEDED} />
        <Group title="Performance" note="These show us which pages people read. Off unless you turn them on." rows={PERFORMANCE} />
        <button type="button" className="ck-save" onClick={save}>Save my choice</button>
      </div>
    </section>
  )
}

function Switch({ label, checked, disabled, onChange }) {
  return (
    <label className="ck-switch">
      {label}
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(event) => onChange?.(event.target.checked)} />
    </label>
  )
}

function Group({ title, note, rows }) {
  return (
    <div>
      <h3>{title}</h3>
      <p>{note}</p>
      <dl>{rows.map(([term, body]) => <div key={term}><dt>{term}</dt><dd>{body}</dd></div>)}</dl>
    </div>
  )
}

export function CookieButtons({ children }) {
  return (
    <div className="ck-buttons">
      <button type="button" className="is-accept" onClick={() => saveConsent('yes')}>Accept all</button>
      <button type="button" className="is-decline" onClick={() => saveConsent('no')}>Decline all</button>
      {children}
    </div>
  )
}

export default CookieNotice
