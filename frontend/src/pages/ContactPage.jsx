import React from 'react'
import { Link } from 'react-router-dom'
import SeoHead, { SITE } from '../components/SeoHead'
import SiteShell from '../components/site/SiteShell'

export const EMAIL = 'support@pingbeat.in'

const REASONS = [
  ['Something isn’t working', 'Tell us the monitor’s name or address, what you expected and roughly when it happened. A screenshot helps.'],
  ['A check looks wrong', 'Send the address and the time. Checks are kept for 30 days, so write before then if you can.'],
  ['Your data', 'To get a copy of it, correct it or close your account, write from the email address you signed up with.'],
  ['A security problem', 'Please tell us privately before you tell anyone else, with enough detail for us to see it for ourselves.'],
  ['A comparison we got wrong', 'If a price or a feature on one of our pages is out of date, send us a link and we’ll correct it.'],
]

function ContactPage() {
  return (
    <SiteShell>
      <SeoHead
        title="Contact PingBEAT"
        description="How to reach PingBEAT about a problem, your data, a security issue or anything else."
        canonical={`${SITE}/contact`}
        jsonLd={{ '@context': 'https://schema.org', '@type': 'ContactPage', name: 'Contact PingBEAT', url: `${SITE}/contact` }}
      />
      <header className="st-top">
        <div className="lp-wrap">
          <h1>Write to us.</h1>
          <p className="st-mail"><a href={`mailto:${EMAIL}`}>{EMAIL}</a></p>
          <p>
            We’re also <a href="https://www.linkedin.com/company/pingbeat/" target="_blank" rel="noopener noreferrer">on LinkedIn</a>.
          </p>
        </div>
      </header>
      <section className="lp-section">
        <div className="lp-wrap">
          <h2>What to put in it</h2>
          <dl className="st-terms">
            {REASONS.map(([term, body]) => <div key={term}><dt>{term}</dt><dd>{body}</dd></div>)}
          </dl>
          <p className="st-aside">Please don’t send passwords or keys. We never need them. <Link to="/privacy">How we handle your data</Link></p>
        </div>
      </section>
    </SiteShell>
  )
}

export default ContactPage
