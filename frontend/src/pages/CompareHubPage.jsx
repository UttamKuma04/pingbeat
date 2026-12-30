import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import SeoHead from '../components/SeoHead'
import SiteShell, { Closing } from '../components/site/SiteShell'
import { CHECKED, COMPETITORS, NEEDS, PINGBEAT } from '../data/competitors'

const TITLE = 'PingBEAT compared with other monitoring tools'
const DESCRIPTION = 'Pick what matters to you and see which uptime monitoring tools fit, PingBEAT included. Prices, limits and where the others do better.'

const SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  name: TITLE,
  description: DESCRIPTION,
  url: 'https://pingbeat.in/compare',
}

const OTHERS = Object.entries(COMPETITORS)
const TOOLS = [['', PINGBEAT], ...OTHERS.filter(([, c]) => !c.closed)]
const CLOSED = OTHERS.filter(([, c]) => c.closed)
const KEYS = Object.keys(NEEDS)

function Tool({ slug, tool, wanted }) {
  const missing = wanted.filter((key) => !tool.has.includes(key))
  const body = (
    <>
      <strong>{tool.name}</strong>
      <span className="st-tool-cost">{tool.cost}</span>
      <span className="st-tool-pads" aria-hidden="true">
        {KEYS.map((key) => (
          <i key={key} title={NEEDS[key]} className={`${tool.has.includes(key) ? 'is-yes' : ''} ${wanted.includes(key) ? 'is-wanted' : ''}`} />
        ))}
      </span>
      <span className="st-tool-fit">
        {wanted.length === 0
          ? `${tool.has.length} of ${KEYS.length}`
          : missing.length ? `Missing: ${missing.map((k) => NEEDS[k].toLowerCase()).join(', ')}` : 'Fits'}
      </span>
    </>
  )
  return (
    <li className={missing.length ? 'is-out' : undefined}>
      {slug
        ? <Link to={`/compare/pingbeat-vs-${slug}`} id={`compare-card-${slug}`}>{body}</Link>
        : <Link to="/about" className="is-us">{body}</Link>}
    </li>
  )
}

function CompareHubPage() {
  const [wanted, setWanted] = useState([])
  const fits = TOOLS.filter(([, tool]) => wanted.every((key) => tool.has.includes(key)))
  const weFit = fits.some(([slug]) => !slug)

  const toggle = (key) => setWanted((now) => (now.includes(key) ? now.filter((k) => k !== key) : [...now, key]))

  return (
    <SiteShell>
      <SeoHead
        title={TITLE}
        description={DESCRIPTION}
        canonical="https://pingbeat.in/compare"
        keywords="uptime monitoring comparison, PingBEAT vs UptimeRobot, PingBEAT vs Pingdom, PingBEAT vs Better Stack, uptime monitoring tools"
        jsonLd={SCHEMA}
      />
      <header className="st-top">
        <div className="lp-wrap">
          <h1>Find the one that fits. It might not be us.</h1>
          <p>Say what you can’t do without, and the tools that lack it drop away.</p>
        </div>
      </header>

      <section className="lp-section st-pick">
        <div className="lp-wrap">
          <div className="st-needs" role="group" aria-label="What do you need?">
            {KEYS.map((key) => (
              <button key={key} type="button" aria-pressed={wanted.includes(key)} onClick={() => toggle(key)}>{NEEDS[key]}</button>
            ))}
          </div>

          <p className="st-pick-say" aria-live="polite">
            {wanted.length === 0 && `${TOOLS.length} tools, and seven things people usually ask for.`}
            {wanted.length > 0 && fits.length === 0 && 'Nothing here does all of that. Try dropping one.'}
            {wanted.length > 0 && fits.length > 0 && (
              <>
                {fits.length === 1 ? '1 tool fits. ' : `${fits.length} tools fit. `}
                {weFit ? 'PingBEAT is one of them.' : 'PingBEAT isn’t one of them.'}
              </>
            )}
            {wanted.length > 0 && <button type="button" onClick={() => setWanted([])}>Start again</button>}
          </p>

          <ul className="st-tools">
            {TOOLS.map(([slug, tool]) => <Tool key={slug} slug={slug} tool={tool} wanted={wanted} />)}
          </ul>
          <p className="lp-small">
            Prices are the lowest advertised when you pay for a year. We looked everything up in {CHECKED}, and some
            features need a paid plan, so check with them before you decide.
          </p>
          {CLOSED.map(([slug, c]) => (
            <p key={slug} className="st-closed">
              Coming from {c.name}? {c.what}. <Link to={`/compare/pingbeat-vs-${slug}`} id={`compare-card-${slug}`}>Where to go next</Link>
            </p>
          ))}
        </div>
      </section>

      <Closing title="Not sure? Try one address.">
        It’s free here and takes a minute. If it doesn’t suit you, you’ve lost a minute.
      </Closing>
    </SiteShell>
  )
}

export default CompareHubPage
