import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import SeoHead from '../components/SeoHead'
import SiteShell from '../components/site/SiteShell'

// Real links, so a crawler or a lost visitor can still reach the rest of the site.
const PLACES = [
  ['/', 'The front page', 'What PingBEAT does'],
  ['/about', 'About', 'How a check works, and what we leave out'],
  ['/compare', 'Compare', 'How it stacks up against other tools'],
  ['/apm/doc', 'Setup guide', 'Timing the requests in your own app'],
]

function NotFoundPage() {
  const { pathname } = useLocation()

  return (
    <SiteShell>
      <SeoHead
        title="Page not found | PingBEAT"
        description="There’s no page at this address."
        robots="noindex, follow"
      />
      <header className="st-top">
        <div className="lp-wrap">
          <div className="st-lost" aria-hidden="true">
            {Array.from({ length: 24 }, (_, i) => <i key={i} style={{ '--step': i }} className={i === 23 ? 'is-miss' : undefined} />)}
          </div>
          <h1>Nothing answered here.</h1>
          <p>There’s no page at <strong className="st-wrap">{pathname}</strong>. The link may be old, or there’s a typo in it.</p>
        </div>
      </header>
      <section className="lp-section">
        <div className="lp-wrap">
          <ul className="st-links">
            {PLACES.map(([to, label, about]) => (
              <li key={to}><Link to={to}><strong>{label}</strong><span>{about}</span></Link></li>
            ))}
          </ul>
        </div>
      </section>
    </SiteShell>
  )
}

export default NotFoundPage
