import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import BrandLogo from '../components/BrandLogo'
import SeoHead from '../components/SeoHead'

// Links out to the pages we actually want crawled, so a crawler (or a person)
// that lands here still reaches the indexable part of the site.
const suggestions = [
  ['/', 'Home', 'Uptime monitoring, APM and status pages'],
  ['/about', 'About PingBEAT', 'Why we built it and what it covers'],
  ['/compare', 'Compare', 'PingBEAT against UptimeRobot, Pingdom, Datadog and more'],
  ['/apm/doc', 'APM SDK docs', 'Instrument Django, FastAPI, Flask or Express'],
]

export default function NotFoundPage() {
  const location = useLocation()

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans selection:bg-emerald-500 selection:text-white">
      <SeoHead
        title="Page Not Found (404) — PingBEAT"
        description="The page you requested does not exist. Browse PingBEAT's uptime monitoring, APM, and status page documentation instead."
        robots="noindex, follow"
      />

      <nav className="sticky top-0 z-50 bg-white/90 backdrop-blur-xl border-b border-slate-200 shadow-sm" role="navigation" aria-label="Main Navigation">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <BrandLogo to="/" />
          <div className="hidden md:flex items-center gap-6 text-sm">
            <Link to="/" className="text-slate-600 hover:text-slate-900 transition-colors font-medium">Home</Link>
            <Link to="/about" className="text-slate-600 hover:text-slate-900 transition-colors font-medium">About</Link>
            <Link to="/compare" className="text-slate-600 hover:text-slate-900 transition-colors font-medium">Compare</Link>
          </div>
        </div>
      </nav>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-20">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-600 mb-3">Error 404</p>
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-950 mb-4">
          This page isn&apos;t being monitored
        </h1>
        <p className="text-lg text-slate-600 leading-relaxed mb-2">
          Nothing lives at <code className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-800 text-base">{location.pathname}</code>.
        </p>
        <p className="text-slate-600 leading-relaxed mb-10">
          The link may be out of date, or the address may have a typo in it.
        </p>

        <ul className="grid gap-3 sm:grid-cols-2">
          {suggestions.map(([to, label, blurb]) => (
            <li key={to}>
              <Link
                to={to}
                className="block h-full rounded-xl border border-slate-200 bg-white p-5 hover:border-emerald-300 hover:shadow-sm transition-all"
              >
                <span className="block font-bold text-slate-950 mb-1">{label}</span>
                <span className="block text-sm text-slate-600 leading-relaxed">{blurb}</span>
              </Link>
            </li>
          ))}
        </ul>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 text-sm text-slate-500">
          &copy; {new Date().getFullYear()} PingBEAT — self-hosted uptime monitoring, APM and status pages.
        </div>
      </footer>
    </div>
  )
}
