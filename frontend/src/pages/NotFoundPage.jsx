import React from 'react'
import SeoHead from '../components/SeoHead'
import SiteHeader from '../components/marketing/SiteHeader'
import SiteFooter from '../components/marketing/SiteFooter'
import { ArrowLink, Button, Eyebrow, StatusDot } from '../components/ui/primitives'

/**
 * Real 404, carrying noindex.
 *
 * Vercel serves index.html with a 200 for every path, so without this page an
 * unknown URL looked like a duplicate of the landing page — a soft 404 in
 * Search Console. The noindex is what tells crawlers to drop the URL.
 */
export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col bg-surface-0">
      <SeoHead
        title="Page not found — PingBEAT"
        description="This page does not exist."
        robots="noindex, nofollow"
      />

      <SiteHeader />

      <main id="main" className="grid-texture relative flex flex-1 items-center overflow-hidden">
        <div className="relative mx-auto w-full max-w-container px-6 py-20 lg:px-8">
          <div className="max-w-xl">
            <Eyebrow>
              <StatusDot status="down" />
              HTTP 404
            </Eyebrow>

            <p className="mt-6 font-mono text-[clamp(4rem,14vw,9rem)] font-semibold leading-none tracking-tight text-ink-0">
              404
            </p>

            <h1 className="mt-6 text-display-md text-balance text-ink-0">
              This page is down. Everything else is up.
            </h1>

            <p className="mt-4 leading-relaxed text-ink-1">
              The URL does not match any route. If you followed a link from somewhere, it
              is pointing at a page that no longer exists.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-6">
              <Button size="lg" to="/">
                Back to home
              </Button>
              <ArrowLink to="/self-hosting">Self-hosting guide</ArrowLink>
              <ArrowLink to="/apm/doc">APM SDK docs</ArrowLink>
            </div>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  )
}
