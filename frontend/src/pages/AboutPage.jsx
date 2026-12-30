import React from 'react'
import { Link } from 'react-router-dom'
import SeoHead from '../components/SeoHead'
import CheckLife from '../components/site/CheckLife'
import SiteShell, { Closing } from '../components/site/SiteShell'

const DOES = [
  ['Checks', 'Opens each address every 5, 10, 30 or 60 minutes. It can send its own headers and body, look for a phrase, and set a limit on how long the answer may take.'],
  ['Messages', 'One when something goes down and one when it’s back. By email, or to Slack, Discord or an address of your own.'],
  ['Incidents', 'Opened and closed by the checks themselves, with the reason and how long it lasted.'],
  ['Records', 'Every check for 30 days, and every finished incident for 180. You can take the checks away as a spreadsheet.'],
  ['Status pages', 'A public page for your customers showing what’s working now and how the last month went.'],
  ['Requests', 'With a small library in your app, how long each page takes, and how often it fails.'],
  ['Certificates', 'How many days each one has left, with a warning in the app during the last two weeks.'],
  ['Planned work', 'Tell it when you’re doing maintenance. It stops checking, sends nothing, and leaves that time out of your uptime.'],
]

const DOESNT = [
  ['Call or text you', 'Messages go to email, Slack, Discord or a webhook. If you need a phone to ring at night, use something with on-call.'],
  ['Check from several countries', 'Checks run from one place. If your site is only unreachable in Brazil, we won’t see it.'],
  ['Ask twice', 'One missed check is enough to message you. You hear sooner, and once in a while it’s a hiccup.'],
  ['Click through your site', 'It opens addresses. It won’t fill in a form or go through a checkout.'],
  ['Look inside your servers', 'Nothing here measures memory or disks.'],
]

const FAQ = [
  ['Is it free?', 'Yes. An account here is free and covers up to 10 monitors and 5 apps. There’s no paid plan.'],
  ['Can I run it on my own server?', 'Yes. Your own copy keeps its records on your server.'],
  ['How quickly will I know?', 'The shortest gap between checks is 5 minutes, so an outage is noticed within about 5 minutes and the message goes straight after.'],
  ['Will it keep messaging me while the site is down?', 'No. You get one message when it goes down and one when it’s back.'],
  ['What counts as down?', 'Whatever you say. By default, an answer other than the one you expect, or no answer in time. You can also say it’s down if a phrase is missing or the answer is too slow.'],
  ['What happens during maintenance?', 'Checks pause for the time you set, so you get no messages and your uptime isn’t affected. They start again on their own.'],
  ['Who can see my monitors?', 'Only you. A status page shows only the monitors you put on it, and only once you make it public.'],
]

const SCHEMA = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': 'https://pingbeat.in/#organization',
      name: 'PingBEAT',
      url: 'https://pingbeat.in',
      logo: 'https://pingbeat.in/logo.svg',
      sameAs: ['https://www.linkedin.com/company/pingbeat/'],
    },
    {
      '@type': 'FAQPage',
      mainEntity: FAQ.map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })),
    },
  ],
}

function AboutPage() {
  return (
    <SiteShell>
      <SeoHead
        title="About PingBEAT"
        description="What PingBEAT does, what it leaves out, and what happens each time it checks your site."
        canonical="https://pingbeat.in/about"
        keywords="about PingBEAT, uptime monitoring, self-hosted uptime monitoring, website monitoring, status pages"
        jsonLd={SCHEMA}
      />

      <header className="st-top">
        <div className="lp-wrap">
          <h1>PingBEAT has one job. It notices.</h1>
          <p>
            Sites break quietly. Often the first to find out is a customer, and most of them don’t write in.
            PingBEAT keeps opening your pages so that you find out first.
          </p>
        </div>
      </header>

      <CheckLife />

      <section id="capabilities" className="lp-section">
        <div className="lp-wrap">
          <h2>What it does</h2>
          <dl className="st-terms">
            {DOES.map(([term, body]) => <div key={term}><dt>{term}</dt><dd>{body}</dd></div>)}
          </dl>
        </div>
      </section>

      <section className="lp-section is-fog">
        <div className="lp-wrap">
          <div className="lp-head">
            <h2>What it doesn’t do</h2>
            <p>Better to find out here than at three in the morning. <Link to="/compare">Other tools do some of these well.</Link></p>
          </div>
          <dl className="st-terms">
            {DOESNT.map(([term, body]) => <div key={term}><dt>{term}</dt><dd>{body}</dd></div>)}
          </dl>
        </div>
      </section>

      <section id="faq" className="lp-section">
        <div className="lp-wrap lp-split">
          <h2>Questions people ask</h2>
          <div className="st-faq">
            {FAQ.map(([question, answer]) => (
              <details key={question}>
                <summary>{question}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <Closing title="See what it notices.">
        Add one address and leave it for a day.
      </Closing>
    </SiteShell>
  )
}

export default AboutPage
