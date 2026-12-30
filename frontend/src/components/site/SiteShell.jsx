import React, { useEffect } from 'react'
import { Link, useLocation, useNavigationType } from 'react-router-dom'
import BrandLogo from '../BrandLogo'
import { TOPICS } from '../../data/topics'
import '../../pages/landing.css'
import '../../pages/site.css'

const SECTIONS = [['how-it-works', 'How it works'], ['features', 'Checks'], ['observability', 'Slow pages']]

// Nav and footer for every public page. `home` is true on the landing page,
// where the first links are jumps within the page.
function SiteShell({ home = false, children }) {
  const { pathname, hash } = useLocation()
  const navigationType = useNavigationType()
  const signedIn = Boolean(localStorage.getItem('access_token'))

  useEffect(() => {
    document.documentElement.classList.add('lp-active')
    document.documentElement.classList.remove('is-known')
    return () => document.documentElement.classList.remove('lp-active')
  }, [])

  // The router leaves the scroll position alone, and the browser can't jump to
  // a section that wasn't on the page when it loaded.
  useEffect(() => {
    const target = hash && document.getElementById(hash.slice(1))
    if (target) target.scrollIntoView({ behavior: 'instant' })
    else if (navigationType === 'PUSH') window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, hash, navigationType])

  return (
    <div className="lp">
      <a className="lp-skip" href="#main-content">Skip to content</a>

      <nav className="lp-nav" aria-label="Main">
        <div className="lp-wrap">
          <BrandLogo to={signedIn ? '/dashboard' : '/'} />
          <div className="lp-nav-links">
            {/* "/" sends anyone signed in to their monitors, so these would go nowhere. */}
            {!signedIn && SECTIONS.map(([id, label]) => (home
              ? <a key={id} href={`#${id}`}>{label}</a>
              : <Link key={id} to={`/#${id}`}>{label}</Link>))}
            <Link to="/compare">Compare</Link>
            <Link to="/about">About</Link>
            <Link to="/apm/doc">Setup guide</Link>
          </div>
          <div className="lp-nav-account">
            {signedIn ? <Link to="/dashboard" className="lp-btn is-small">Your monitors</Link> : (
              <>
                <Link to="/login" id="nav-link-login">Sign in</Link>
                <Link to="/register" id="nav-btn-register" className="lp-btn is-small">Start free</Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main id="main-content">{children}</main>

      <footer className="lp-footer">
        <div className="lp-wrap">
          <p>© {new Date().getFullYear()} PingBEAT</p>
          <nav aria-label="Footer">
            {Object.entries(TOPICS).map(([slug, { link }]) => <Link key={slug} to={`/${slug}`}>{link}</Link>)}
            <i aria-hidden="true" />
            <Link to="/about">About</Link>
            <Link to="/apm/doc">Setup guide</Link>
            <Link to="/compare">Compare</Link>
            <Link to="/contact">Contact</Link>
            <Link to="/privacy">Privacy</Link>
            <Link to="/cookies">Cookies</Link>
            {!signedIn && <Link to="/login">Sign in</Link>}
            {!signedIn && <Link to="/register">Create an account</Link>}
            <a href="https://www.linkedin.com/company/pingbeat/" target="_blank" rel="noopener noreferrer" className="lp-social">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
                <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.55V9h3.57v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z" />
              </svg>
              LinkedIn
            </a>
          </nav>
        </div>
      </footer>
    </div>
  )
}

export function Closing({ title, children }) {
  return (
    <section className="lp-end">
      <div className="lp-wrap">
        <h2>{title}</h2>
        <div>
          <p>{children}</p>
          <div className="lp-hero-actions">
            <Link to="/register" className="lp-btn is-light">Start free</Link>
          </div>
        </div>
      </div>
    </section>
  )
}

export default SiteShell
