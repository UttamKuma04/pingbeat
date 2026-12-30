import React from 'react'
import { Link } from 'react-router-dom'
import SeoHead from '../components/SeoHead'
import BeatWall from '../components/landing/BeatWall'
import NightStory from '../components/landing/NightStory'
import CheckSentence from '../components/landing/CheckSentence'
import RequestSwarm from '../components/landing/RequestSwarm'
import StatusSpecimen from '../components/landing/StatusSpecimen'
import SiteShell, { Closing } from '../components/site/SiteShell'

const TITLE = 'PingBEAT: free uptime monitoring, alerts and status pages'
const DESCRIPTION =
  'PingBEAT checks your website and APIs around the clock, messages you when something breaks, and keeps a record of every outage. Free to use, or run your own copy.'

// Declared once so SeoHead’s effect does not re-run on every render.
const SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'PingBEAT',
  applicationCategory: 'DeveloperApplication',
  operatingSystem: 'Web',
  url: 'https://www.pingbeat.in/',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  description: DESCRIPTION,
}

const COMPARISONS = [
  ['uptimerobot', 'UptimeRobot'],
  ['pingdom', 'Pingdom'],
  ['better-stack', 'Better Stack'],
  ['datadog', 'Datadog'],
  ['signoz', 'SigNoz'],
]

const BUSY_HOURS = [0, 0, 1, 3, 1, 0, 0, 0, 1, 2, 1, 0, 0, 1, 0, 0, 2, 3, 1, 0, 0, 0, 0, 0]

const EXTRAS = [
  {
    title: 'Certificates that are about to expire',
    body: 'The expiry date gets read on every check. Once there are fewer than 14 days left, the monitor shows a warning.',
    drawing: (
      <div className="lp-cert">
        <span className="lp-cert-bar"><i /></span>
        <span>13 days left</span>
      </div>
    ),
  },
  {
    title: 'Planned work',
    body: "Say when you’re deploying. Checks wait until you’re done, and that time doesn’t count against your uptime.",
    drawing: (
      <div className="lp-window">
        {Array.from({ length: 16 }, (_, i) => <i key={i} className={i > 5 && i < 11 ? 'is-planned' : ''} />)}
      </div>
    ),
  },
  {
    title: 'A log you can search',
    body: 'Your latest checks, with the answer and the timing of each. Filter them, or download a monitor’s last 30 days as a spreadsheet.',
    drawing: (
      <table className="lp-log">
        <tbody>
          <tr><td>03:10</td><td>200</td><td>241 ms</td></tr>
          <tr className="is-bad"><td>03:15</td><td>500</td><td>failed</td></tr>
          <tr><td>03:35</td><td>200</td><td>256 ms</td></tr>
        </tbody>
      </table>
    ),
  },
  {
    title: 'The hours things tend to break',
    body: 'See your outages by time of day and how long they usually last.',
    drawing: (
      <div className="lp-hours">
        {BUSY_HOURS.map((n, i) => <i key={i} data-n={n} />)}
        <span>midnight</span><span>noon</span><span>11 pm</span>
      </div>
    ),
  },
  {
    title: 'An uptime badge',
    body: 'For your README or your footer. It works for anything on a public status page and updates itself.',
    drawing: <span className="lp-badge"><b>uptime</b><b>99.93%</b></span>,
  },
]

function LandingPage() {
  return (
    <SiteShell home>
      <SeoHead title={TITLE} description={DESCRIPTION} canonical="https://www.pingbeat.in/" jsonLd={SCHEMA} />

      <header className="lp-hero">
        <BeatWall>
          <div className="lp-hero-copy">
            <h1>If your site misses a beat, you’ll hear about it.</h1>
            <p>
              PingBEAT checks your website and APIs around the clock. When one stops answering, you get a
              message saying what broke and why.
            </p>
            <div className="lp-hero-actions">
              <Link to="/register" className="lp-btn">Start free</Link>
              <span>No card needed.</span>
            </div>
          </div>
        </BeatWall>
      </header>

      <NightStory />

      <section id="features" className="lp-section">
        <div className="lp-wrap">
          <div className="lp-head">
            <h2>You decide what “working” means.</h2>
            <p>
              A page can load and still be broken. So a check can look for a phrase and time the answer as well as
              see that the page is there. Click anything underlined to change it. It works for{' '}
              <Link to="/free-uptime-monitoring">websites</Link> and <Link to="/api-monitoring">APIs</Link>.
            </p>
          </div>
          <CheckSentence />
        </div>
      </section>

      <section id="observability" className="lp-section is-fog">
        <div className="lp-wrap">
          <div className="lp-head">
            <h2>Slow pages never send an error.</h2>
            <p>
              People just leave. Add a small library to your app and PingBEAT times each request, so you can see
              which pages drag, and how often. <Link to="/apm/doc">How to set it up</Link>
            </p>
          </div>
          <RequestSwarm />
        </div>
      </section>

      <section id="status-pages" className="lp-section is-mint">
        <div className="lp-wrap lp-split">
          <div className="lp-head">
            <h2>Give people somewhere to look.</h2>
            <p>
              When something is wrong, customers want to know that you know. Pick which services to show and share
              the link. The page updates from the same checks you see, so there’s nothing to write at three in
              the morning.
            </p>
            <p>You can also keep a page private until it’s ready. <Link to="/status-page">More about status pages</Link></p>
          </div>
          <StatusSpecimen />
        </div>
      </section>

      <section className="lp-section">
        <div className="lp-wrap">
          <h2 className="lp-extras-title">It also keeps an eye on</h2>
          <ul className="lp-extras">
            {EXTRAS.map((e) => (
              <li key={e.title}>
                <h3>{e.title}</h3>
                <p>{e.body}</p>
                <div className="lp-drawing" aria-hidden="true">{e.drawing}</div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="compare" className="lp-section lp-compare">
        <div className="lp-wrap lp-split">
          <div className="lp-head">
            <h2>Already using something else?</h2>
            <p>
              We wrote up how PingBEAT compares, including the things the others do better. If one of them suits
              you more, use it.
            </p>
            <Link to="/compare">See all the comparisons</Link>
          </div>
          <ul className="lp-versus">
            {COMPARISONS.map(([slug, name]) => (
              <li key={slug}>
                <Link to={`/compare/pingbeat-vs-${slug}`}>
                  {name}
                  <svg viewBox="0 0 24 12" aria-hidden="true"><path d="M0 6h22M17 1l5 5-5 5" /></svg>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Closing title="Give it one address to watch.">
        Start with the page you’d least like to lose. You can use PingBEAT here for free, or run
        your own copy, so your data stays with you.
      </Closing>
    </SiteShell>
  )
}

export default LandingPage
