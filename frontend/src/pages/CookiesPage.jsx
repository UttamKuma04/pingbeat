import React from 'react'
import { Link } from 'react-router-dom'
import SeoHead from '../components/SeoHead'
import { CookieButtons } from '../components/site/CookieNotice'
import SiteShell from '../components/site/SiteShell'
import { MEASUREMENT_ID } from '../googleAnalytics'
import { useConsent } from '../utils/consent'
import { NEEDED, PERFORMANCE } from '../utils/cookieList'

const Terms = ({ rows }) => (
  <dl className="st-terms">{rows.map(([term, body]) => <div key={term}><dt>{term}</dt><dd>{body}</dd></div>)}</dl>
)

function CookiesPage() {
  const consent = useConsent()

  return (
    <SiteShell>
      <SeoHead
        title="Cookies | PingBEAT"
        description="What PingBEAT stores in your browser, why, and how to change your mind."
        canonical="https://www.pingbeat.in/cookies"
      />
      <header className="st-top">
        <div className="lp-wrap">
          <h1>What we keep in your browser</h1>
          <p>A few things the site can’t work without, and one it can. You decide about that one.</p>
        </div>
      </header>

      {MEASUREMENT_ID && (
        <section className="lp-section">
          <div className="lp-wrap">
            <h2>Performance, only if you agree</h2>
            <Terms rows={PERFORMANCE} />
            <p style={{ margin: '2rem 0 1rem' }} role="status">
              {consent === 'yes' && 'You accepted these. You can change your mind at any time.'}
              {consent === 'no' && 'You declined these, so they aren’t set.'}
              {!consent && 'You haven’t chosen yet, so these aren’t set.'}
            </p>
            <CookieButtons />
          </div>
        </section>
      )}

      <section className="lp-section is-fog">
        <div className="lp-wrap">
          <h2>Strictly necessary, always on</h2>
          <Terms rows={NEEDED} />
          <p style={{ marginTop: '2rem', maxWidth: '40rem' }}>
            We also count page views with Vercel, which hosts this site. That doesn’t use cookies.{' '}
            <Link to="/privacy">Everything else we keep</Link>
          </p>
        </div>
      </section>
    </SiteShell>
  )
}

export default CookiesPage
