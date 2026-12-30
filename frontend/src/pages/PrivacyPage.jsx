import React from 'react'
import { Link } from 'react-router-dom'
import SeoHead, { SITE } from '../components/SeoHead'
import SiteShell from '../components/site/SiteShell'
import { EMAIL } from './ContactPage'

const UPDATED = '30 December 2026'

// These match the clean-up jobs in backend/monitoring/tasks.py and backend/panel/tasks.py. Change them together.
const KEPT = [
  ['Your account', 'Until you ask us to delete it. We may delete one that was never used.'],
  ['Monitors, apps, status pages and planned work', 'Until you delete them, or your account goes.'],
  ['Results of checks', '30 days.'],
  ['Outages that have finished', '180 days.'],
  ['The record of what you do in your account', '180 days.'],
  ['Request timings from your apps', '7 days one by one, then 90 days as totals for each minute.'],
]

const HELPERS = [
  ['Amazon Web Services', 'Runs our server, in Mumbai, India.'],
  ['Supabase', 'Holds our database, in Mumbai, India.'],
  ['Vercel', 'Delivers this website and counts page views without cookies.'],
  ['Brevo', 'Sends our emails. It gets your email address, your first name if we have it, and the message.'],
  ['Zoho', 'Runs the mailbox you reach when you write to us.'],
  ['Google', 'Confirms who you are, if you sign in with Google. Also Google Analytics, only if you agree to it.'],
]

const Terms = ({ rows }) => (
  <dl className="st-terms is-docs">{rows.map(([term, body]) => <div key={term}><dt>{term}</dt><dd>{body}</dd></div>)}</dl>
)

function PrivacyPage() {
  return (
    <SiteShell>
      <SeoHead
        title="Privacy policy | PingBEAT"
        description="What PingBEAT knows about you, why, how long it’s kept, who else handles it and how to have it deleted."
        canonical={`${SITE}/privacy`}
      />
      <header className="st-top">
        <div className="lp-wrap">
          <h1>Privacy policy</h1>
          <p>
            We keep what we need to watch your sites and message you. We don’t sell it, and there are no adverts here.
          </p>
          <p>Last changed on {UPDATED}.</p>
        </div>
      </header>

      <section className="lp-section">
        <div className="lp-wrap st-prose">
          <div>
            <h2>Who we are</h2>
            <div>
              <p>PingBEAT is the company that runs this website and the monitoring service on it, and is responsible for the personal data described here. In this policy, “we” means PingBEAT. You can reach us at <a href={`mailto:${EMAIL}`}>{EMAIL}</a>.</p>
            </div>
          </div>

          <div>
            <h2>What we collect</h2>
            <div>
              <h3>When you make an account</h3>
              <p>Your email address, a password and, if you give it, your first name, which we use to greet you in emails. The password is stored scrambled, so we can’t read it. We email you a code to check that the address is yours, and until you enter it we keep what you typed for 15 minutes at most. If you use Google, we get your email address and first name from Google, and no password.</p>
              <h3>When you use PingBEAT</h3>
              <p>What you type in: the addresses to check, their names and tags, any headers and body to send, and where to send messages. Then what the checks find: when each one ran, the answer, how long it took and why it failed.</p>
              <p>We also keep a record of what’s done in your account, such as signing in or adding a monitor, with the time and IP address, and when you were last here. The people who run PingBEAT can look at it, along with your email address and what you’ve set up. Our admin pages don’t show passwords, or the headers and body you’ve saved.</p>
              <h3>When you add our library to your own app</h3>
              <p>For each request: the path, the method, the status, how long it took, when it happened and, if there was one, the error message. We don’t ask for your visitors’ names, IP addresses or what they sent. Paths and error messages can contain personal details if your app puts them there, so it’s worth checking yours.</p>
              <h3>When you visit</h3>
              <p>Our server and our suppliers see your IP address, as any website does. We use it to deliver pages, find faults and slow down anyone guessing passwords. If you agree to it, Google Analytics also records which pages you read. <Link to="/cookies">What we keep in your browser</Link></p>
              <h3>When you write to us</h3>
              <p>Your message and your email address.</p>
            </div>
          </div>

          <div>
            <h2>What we use it for</h2>
            <div>
              <p>To run the checks, send you messages, show your status pages and keep your account safe. That’s what you signed up for, so it’s how we fulfil our agreement with you.</p>
              <p>To fix faults and stop abuse, which we have a legitimate interest in doing.</p>
              <p>To email you now and then about PingBEAT itself, which we have a legitimate interest in doing. Every one of those has a link that stops them. Alerts about your monitors carry on.</p>
              <p>To see which pages people read, only with your consent. You can take it back at any time on the <Link to="/cookies">cookies page</Link>.</p>
            </div>
          </div>

          <div>
            <h2>What other people can see</h2>
            <div>
              <p>Nothing, unless you make a status page public. Then anyone with the link can see the page’s name and, for each monitor you chose, its name and address, its certificate’s details, how it has been doing and, if it’s down, why.</p>
              <p>If you send messages to Slack, Discord or another address, those services receive them and handle them under their own policies.</p>
            </div>
          </div>

          <div>
            <h2>How long we keep it</h2>
            <Terms rows={KEPT} />
          </div>

          <div>
            <h2>Who helps us</h2>
            <div>
              <p>These companies handle some of it for us, so that PingBEAT can work. Some of them may do so outside your country.</p>
              <Terms rows={HELPERS} />
              <p>We’d also hand something over if the law required it.</p>
            </div>
          </div>

          <div>
            <h2>What you can ask for</h2>
            <div>
              <p>You can ask for a copy of what we have about you, ask us to correct it, or ask us to delete it. Write to <a href={`mailto:${EMAIL}`}>{EMAIL}</a> from the address you signed up with. We’ll do it within 30 days.</p>
              <p>Depending on where you live, you may also be able to object to how we use it, or complain to your data protection authority. We’d be glad of the chance to put it right first.</p>
            </div>
          </div>

          <div>
            <h2>The rest</h2>
            <div>
              <p>Connections to PingBEAT are encrypted. No service can promise that nothing will ever go wrong, so please use keys with as little access as possible in anything you save here.</p>
              <p>PingBEAT isn’t meant for anyone under 18.</p>
              <p>If this policy changes, the date at the top changes too. If the change is a big one, we’ll email you.</p>
            </div>
          </div>
        </div>
      </section>
    </SiteShell>
  )
}

export default PrivacyPage
