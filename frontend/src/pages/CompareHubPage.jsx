import React from 'react'
import SiteHeader from '../components/marketing/SiteHeader'
import SiteFooter from '../components/marketing/SiteFooter'
import { Link } from 'react-router-dom'
import SeoHead from '../components/SeoHead'
import BrandLogo from '../components/BrandLogo'
import { COMPETITORS } from '../data/competitors'
import Reveal from '../components/Reveal'

const colorMap = {
  emerald: { bg: 'bg-brand-950/40', border: 'border-brand-600/40', badge: 'bg-brand-950/40 text-brand-400', dot: 'bg-brand-500' },
  cyan:    { bg: 'bg-surface-2',   border: 'border-line',        badge: 'bg-info/10 text-info',             dot: 'bg-info' },
  amber:   { bg: 'bg-degraded/10',   border: 'border-degraded/40',   badge: 'bg-degraded/10 text-degraded',     dot: 'bg-degraded' },
  purple:  { bg: 'bg-surface-2',   border: 'border-line',        badge: 'bg-ssl/10 text-ssl',               dot: 'bg-ssl' },
  red:     { bg: 'bg-down/10',     border: 'border-down/40',     badge: 'bg-down/10 text-down',         dot: 'bg-down' },
  blue:    { bg: 'bg-surface-2',   border: 'border-line',        badge: 'bg-info/10 text-info',             dot: 'bg-info' },
}

// Derived from the shared COMPETITORS data (see ../data/competitors) so this
// hub's cards can never drift out of sync with what ComparePage.jsx renders
// for each slug.
const COMPARISONS = Object.entries(COMPETITORS).map(([slug, c]) => ({
  slug,
  name: c.name,
  category: c.category,
  summary: c.summary,
  highlight: c.highlight,
  color: c.color,
}))

const hubSchema = {
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: 'PingBEAT vs Competitors — Uptime Monitoring Comparisons',
  description: 'Compare PingBEAT with UptimeRobot, Pingdom, Better Stack, Datadog, SigNoz, Sentry, Netdata, and more. Find the best uptime monitoring and APM tool for your needs.',
  url: 'https://pingbeat.in/compare',
}

export default function CompareHubPage() {
  const isAuthenticated = !!localStorage.getItem('access_token')

  return (
    <div className="min-h-screen bg-surface-1 text-ink-0 flex flex-col font-sans selection:bg-brand-500 selection:text-ink-0">
      <SeoHead
        title="PingBEAT vs Competitors — Uptime Monitoring Comparisons"
        description="Compare PingBEAT with UptimeRobot, Pingdom, Better Stack, Datadog, SigNoz, Sentry, Checkly, and more. Side-by-side feature, pricing, and self-hosting comparisons."
        canonical="https://pingbeat.in/compare"
        keywords="uptime monitoring comparison, PingBEAT vs UptimeRobot, PingBEAT vs Pingdom, PingBEAT vs Datadog, PingBEAT vs Better Stack, PingBEAT alternatives, uptime monitoring tools comparison, best uptime monitoring tool, open source uptime monitoring alternative"
        jsonLd={hubSchema}
      />

      {/* ── Nav ── */}
      <SiteHeader />

      <main className="flex-1">
        {/* ── Hero ── */}
        <header className="bg-surface-2 border-b border-line">
          <div className="max-w-6xl mx-auto px-6 py-14 sm:py-20">
            <Reveal>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-brand-950/40 text-brand-400 border border-brand-600/40 mb-6 uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-500 animate-pulse" />
                {COMPARISONS.length} comparisons available
              </div>
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-ink-0 tracking-tight leading-tight mb-5">
                PingBEAT vs Every<br className="hidden sm:block" />{' '}
                <span className="text-brand-400">Monitoring Tool</span>
              </h1>
              <p className="text-lg text-ink-1 max-w-3xl mb-6 leading-relaxed">
                Detailed side-by-side comparisons of PingBEAT against the most popular uptime monitoring,
                APM, and observability tools. Features, pricing, self-hosting, and use cases — honestly compared.
              </p>
              <div className="flex flex-wrap gap-3 text-sm">
                {['Free self-hosted', 'MIT open-source', '30-second checks', 'No monitor limits', 'APM included'].map(tag => (
                  <span key={tag} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand-950/40 border border-brand-600/40 text-brand-400 font-semibold text-xs">
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                    {tag}
                  </span>
                ))}
              </div>
            </Reveal>
          </div>
        </header>

        {/* ── Comparison cards grid ── */}
        <section className="py-16 max-w-6xl mx-auto px-6">
          <Reveal className="mb-8">
            <h2 className="text-xl font-extrabold text-ink-0">All Comparisons</h2>
            <p className="text-ink-2 text-sm mt-1">Click any card to see the full feature-by-feature breakdown.</p>
          </Reveal>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {COMPARISONS.map((comp, i) => {
              const c = colorMap[comp.color] || colorMap.emerald
              return (
                <Reveal key={comp.slug} delay={i * 40}>
                  <Link
                    to={`/compare/pingbeat-vs-${comp.slug}`}
                    id={`compare-card-${comp.slug}`}
                    className={`block rounded-xl border ${c.border} ${c.bg} p-5 hover: transition-all duration-200 group`}
                    aria-label={`Compare PingBEAT vs ${comp.name}`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${c.dot}`} />
                        <span className="text-[10px] font-bold uppercase tracking-wider text-ink-2">{comp.category}</span>
                      </div>
                      <svg className="w-4 h-4 text-ink-2 group-hover:text-brand-400 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </div>
                    <h3 className="font-extrabold text-ink-0 text-lg mb-2 group-hover:text-brand-400 transition-colors">
                      PingBEAT vs {comp.name}
                    </h3>
                    <p className="text-sm text-ink-1 leading-relaxed mb-4">{comp.summary}</p>
                    <span className={`inline-block text-[11px] font-bold px-2.5 py-1 rounded-full ${c.badge}`}>
                      {comp.highlight}
                    </span>
                  </Link>
                </Reveal>
              )
            })}
          </div>
        </section>

        {/* ── Why PingBEAT wins ── */}
        <section className="py-16 bg-surface-2 border-y border-line">
          <div className="max-w-6xl mx-auto px-6">
            <Reveal className="mb-10 text-center">
              <h2 className="text-2xl font-extrabold text-ink-0 mb-3">What makes PingBEAT different</h2>
              <p className="text-ink-1 text-lg max-w-2xl mx-auto">Most monitoring tools force you to choose between features and cost. PingBEAT is built on a different premise.</p>
            </Reveal>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                { emoji: '🔒', title: 'Your data, always', body: 'Every check log, incident, and metric stays in your own PostgreSQL database. No third-party cloud ever receives your monitoring data.' },
                { emoji: '⚡', title: '30-second checks', body: 'Most free SaaS tools poll every 5 minutes. PingBEAT checks every 30 seconds — catching outages 10× faster.' },
                { emoji: '📊', title: 'APM built-in', body: 'Endpoint latency (P95, P99), error rates, and traffic volume — no separate APM subscription needed.' },
                { emoji: '🐳', title: 'One-command setup', body: 'docker compose up --build starts the entire stack. No complex agent configuration or multi-step onboarding.' },
              ].map((item, i) => (
                <Reveal key={item.title} delay={i * 60} className="rounded-xl border border-line bg-surface-1 p-5">
                  <p className="text-3xl mb-3">{item.emoji}</p>
                  <h3 className="font-bold text-ink-0 mb-2 text-sm">{item.title}</h3>
                  <p className="text-xs leading-relaxed text-ink-1">{item.body}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* ── CTA ── */}
        <section className="py-20 max-w-6xl mx-auto px-6 text-center">
          <Reveal>
            <h2 className="text-2xl font-extrabold text-ink-0 mb-4">Ready to try PingBEAT?</h2>
            <p className="text-ink-1 text-lg mb-8 max-w-xl mx-auto">Self-host in 5 minutes. Free forever. No credit card required.</p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                to="/register"
                id="compare-hub-cta-register"
                className="inline-block px-8 py-3.5 bg-brand-600 hover:bg-brand-500 text-ink-0 font-semibold rounded-lg transition-all duration-200 transform hover:scale-[1.02]"
              >
                Get Started — It's Free
              </Link>
              <a
                href="https://github.com/UttamKuma04/pingbeat"
                target="_blank"
                rel="noopener noreferrer"
                id="compare-hub-cta-github"
                className="inline-block px-8 py-3.5 bg-surface-3 hover:bg-line text-ink-0 border border-line font-semibold rounded-lg transition-all duration-200"
              >
                ⭐ Star on GitHub
              </a>
            </div>
          </Reveal>
        </section>
      </main>

      {/* ── Footer ── */}
      <SiteFooter />
    </div>
  )
}
