import React from 'react'
import { Link } from 'react-router-dom'
import SeoHead, { SITE } from '../components/SeoHead'
import SiteShell, { Closing } from '../components/site/SiteShell'
import { TOPICS } from '../data/topics'

function TopicPage({ slug }) {
  const topic = TOPICS[slug]
  const url = `${SITE}/${slug}`

  return (
    <SiteShell>
      <SeoHead
        title={topic.title}
        description={topic.description}
        canonical={url}
        jsonLd={{
          '@context': 'https://schema.org',
          '@graph': [
            { '@type': 'WebPage', name: topic.h1, description: topic.description, url },
            {
              '@type': 'FAQPage',
              mainEntity: topic.faq.map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })),
            },
          ],
        }}
      />

      <header className="st-top">
        <div className="lp-wrap">
          <h1>{topic.h1}</h1>
          <p>{topic.intro}</p>
          <div className="lp-hero-actions">
            <Link to="/register" className="lp-btn">Start free</Link>
            <span>No card needed.</span>
          </div>
        </div>
      </header>

      <section className="lp-section">
        <div className="lp-wrap">
          <h2>{topic.stepsTitle}</h2>
          <dl className="st-terms">
            {topic.steps.map(([term, body]) => <div key={term}><dt>{term}</dt><dd>{body}</dd></div>)}
          </dl>
        </div>
      </section>

      <section className="lp-section is-fog">
        <div className="lp-wrap st-prose">
          {topic.sections.map(([heading, paragraphs]) => (
            <div key={heading}>
              <h2>{heading}</h2>
              <div>{paragraphs.map((p) => <p key={p}>{p}</p>)}</div>
            </div>
          ))}
          {topic.more && <p><Link to={topic.more[0]}>{topic.more[1]}</Link></p>}
        </div>
      </section>

      <section className="lp-section">
        <div className="lp-wrap lp-split">
          <div className="st-reasons">
            <h2>What it won’t do</h2>
            <ul>{topic.limits.map((limit) => <li key={limit}>{limit}</li>)}</ul>
            <p className="st-aside"><Link to="/compare">See which tools do</Link></p>
          </div>
          <div>
            <h2 className="st-faq-title">Questions people ask</h2>
            <div className="st-faq">
              {topic.faq.map(([question, answer]) => (
                <details key={question}>
                  <summary>{question}</summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>

      <Closing title="Give it one address.">
        Leave it for a day and see what it notices.
      </Closing>
    </SiteShell>
  )
}

export default TopicPage
