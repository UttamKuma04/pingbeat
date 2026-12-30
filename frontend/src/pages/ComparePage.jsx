import React from 'react'
import { Link, useParams } from 'react-router-dom'
import SeoHead from '../components/SeoHead'
import SiteShell from '../components/site/SiteShell'
import NotFoundPage from './NotFoundPage'
import { CHECKED, COMPETITORS, NEEDS, PINGBEAT } from '../data/competitors'
import { DETAILS } from '../data/comparisonDetails'

const PREFIX = 'pingbeat-vs-'

function Has({ yes }) {
  return <span className={`st-has ${yes ? 'is-yes' : ''}`}>{yes ? 'Yes' : 'No'}</span>
}

function ComparePage() {
  const { page } = useParams()
  if (!page.startsWith(PREFIX)) return <NotFoundPage />
  const slug = page.slice(PREFIX.length)
  const other = Object.hasOwn(COMPETITORS, slug) ? COMPETITORS[slug] : null

  if (!other) {
    return (
      <SiteShell>
        {/* Any address of this shape reaches here, so keep them out of search. */}
        <SeoHead
          title="Comparison not found | PingBEAT"
          description="We haven’t compared PingBEAT with this tool."
          robots="noindex, follow"
        />
        <header className="st-top">
          <div className="lp-wrap">
            <h1>We haven’t written that one.</h1>
            <p>There’s no comparison with <span className="st-wrap">“{slug}”</span> yet. <Link to="/compare">See the ones we have</Link></p>
          </div>
        </header>
      </SiteShell>
    )
  }

  const { name } = other
  const title = other.closed ? `${name} has closed. Is PingBEAT a fit?` : `PingBEAT vs ${name}: price, checks and which to pick`
  const description = other.closed
    ? `${other.description} What PingBEAT does the same, what it doesn’t, and where else to look.`
    : `PingBEAT and ${name} side by side: price, how often they check, what each one does, and when to pick ${name} instead.`
  const canonical = `https://www.pingbeat.in/compare/pingbeat-vs-${slug}`
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: title,
    description,
    url: canonical,
    breadcrumb: {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://www.pingbeat.in' },
        { '@type': 'ListItem', position: 2, name: 'Compare', item: 'https://www.pingbeat.in/compare' },
        { '@type': 'ListItem', position: 3, name: `PingBEAT vs ${name}`, item: canonical },
      ],
    },
  }

  return (
    <SiteShell>
      <SeoHead title={title} description={description} canonical={canonical} jsonLd={schema} />

      <header className="st-top">
        <div className="lp-wrap">
          <h1>{other.closed ? `${name} has closed.` : `PingBEAT or ${name}?`}</h1>
          <p>{other.description}</p>
        </div>
      </header>

      <section className="lp-section">
        <div className="lp-wrap">
          <div className={other.closed ? undefined : 'lp-split'}>
            {!other.closed && (
              <div className="st-reasons">
                <h2>Pick {name} if</h2>
                <ul>{other.them.map((r) => <li key={r}>{r}</li>)}</ul>
              </div>
            )}
            <div className="st-reasons">
              <h2>{other.closed ? 'PingBEAT could replace it if' : 'Pick PingBEAT if'}</h2>
              <ul>{other.us.map((r) => <li key={r}>{r}</li>)}</ul>
            </div>
          </div>
        </div>
      </section>

      {!other.closed && (
        <section className="lp-section is-fog">
          <div className="lp-wrap">
            <h2>Side by side</h2>
            <div className="st-table-scroll">
              <table className="st-table">
                <thead>
                  <tr><td /><th scope="col">PingBEAT</th><th scope="col">{name}</th></tr>
                </thead>
                <tbody>
                  <tr><th scope="row">What it costs</th><td>{PINGBEAT.cost}</td><td>{other.cost}</td></tr>
                  <tr><th scope="row">How often it checks</th><td>{PINGBEAT.fastest}</td><td>{other.fastest}</td></tr>
                  {Object.entries(NEEDS).map(([key, label]) => (
                    <tr key={key}>
                      <th scope="row">{label}</th>
                      <td><Has yes={PINGBEAT.has.includes(key)} /></td>
                      <td><Has yes={other.has.includes(key)} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="lp-small">
              Looked up in {CHECKED}. {name}’s price is the lowest advertised when you pay for a year, and some features
              may need a dearer plan. Their own site has the final word.
            </p>
          </div>
        </section>
      )}

      <section className="lp-section">
        <div className="lp-wrap st-prose">
          {DETAILS[slug].map(([heading, body]) => (
            <div key={heading}><h2>{heading}</h2><div><p>{body}</p></div></div>
          ))}
        </div>
      </section>

      <section className="lp-section is-mint">
        <div className="lp-wrap st-verdict">
          <h2>{other.closed ? 'Before you move' : 'If you asked us'}</h2>
          <div>
            <p>{other.verdict}</p>
            <div className="lp-hero-actions">
              <Link to="/register" id="compare-cta-register" className="lp-btn">Try PingBEAT free</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="lp-section">
        <div className="lp-wrap">
          <h2>Other comparisons</h2>
          <ul className="st-more">
            {Object.entries(COMPETITORS).filter(([s]) => s !== slug).map(([s, c]) => (
              <li key={s}><Link to={`/compare/pingbeat-vs-${s}`}>{c.name}</Link></li>
            ))}
          </ul>
        </div>
      </section>
    </SiteShell>
  )
}

export default ComparePage
