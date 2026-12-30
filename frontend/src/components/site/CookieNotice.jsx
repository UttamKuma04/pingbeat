import React, { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { MEASUREMENT_ID, startAnalytics, stopAnalytics } from '../../googleAnalytics'
import { saveConsent, useConsent } from '../../utils/consent'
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

  // The cookies page has the same two buttons in it.
  if (!MEASUREMENT_ID || consent || theirs || pathname === '/cookies') return null

  return (
    <section className="ck" aria-label="Cookies">
      <h2>Can we count your visit?</h2>
      <p>
        We’d like to use Google Analytics to see which pages people read. It sets cookies. Everything works the
        same if you say no. <Link to="/cookies">What we store</Link>
      </p>
      <CookieButtons />
    </section>
  )
}

export function CookieButtons({ consent }) {
  return (
    <div className="ck-buttons">
      <button type="button" aria-pressed={consent && consent === 'no'} onClick={() => saveConsent('no')}>No thanks</button>
      <button type="button" aria-pressed={consent && consent === 'yes'} onClick={() => saveConsent('yes')}>That’s fine</button>
    </div>
  )
}

export default CookieNotice
