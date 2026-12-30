import React from 'react'
import SeoHead from '../components/SeoHead'
import { CookieButtons } from '../components/site/CookieNotice'
import SiteShell from '../components/site/SiteShell'
import { MEASUREMENT_ID } from '../googleAnalytics'
import { useConsent } from '../utils/consent'

const NEEDED = [
  ['Staying signed in', 'Two keys that prove it’s you. They’re removed when you sign out.'],
  ['How you like the app', 'The list or grid view, how often it updates, whether the menu is narrow, and which incidents you’ve marked as seen.'],
  ['Your answer about cookies', 'Kept for a year, so we don’t ask on every visit.'],
  ['Google sign-in', 'On the sign-in pages, Google sets a cookie called g_state for its button. It lasts about six months.'],
]

const OPTIONAL = [
  ['_ga', 'Google Analytics. A random number that tells one visitor from another. Lasts up to 2 years.'],
  ['_ga_ and an ID', 'Google Analytics. Keeps track of a single visit. Lasts up to 2 years.'],
]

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
        canonical="https://pingbeat.in/cookies"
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
            <h2>Only if you say yes</h2>
            <Terms rows={OPTIONAL} />
            <p style={{ marginTop: '2rem' }} role="status">
              {consent === 'yes' && 'You said yes. You can change your mind at any time.'}
              {consent === 'no' && 'You said no, so these aren’t set.'}
              {!consent && 'You haven’t said yet, so these aren’t set. Can we count your visits?'}
            </p>
            <CookieButtons consent={consent} />
          </div>
        </section>
      )}

      <section className="lp-section is-fog">
        <div className="lp-wrap">
          <h2>Always there</h2>
          <Terms rows={NEEDED} />
          <p style={{ marginTop: '2rem', maxWidth: '40rem' }}>
            We also count page views with Vercel, which hosts this site. That doesn’t use cookies.
          </p>
        </div>
      </section>
    </SiteShell>
  )
}

export default CookiesPage
