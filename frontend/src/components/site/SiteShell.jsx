import React, { useEffect } from 'react'
import { Link, useLocation, useNavigationType } from 'react-router-dom'
import BrandLogo from '../BrandLogo'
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
            <Link to="/about">About</Link>
            <Link to="/apm/doc">Setup guide</Link>
            <Link to="/compare">Compare</Link>
            <Link to="/cookies">Cookies</Link>
            {!signedIn && <Link to="/login">Sign in</Link>}
            {!signedIn && <Link to="/register">Create an account</Link>}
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
