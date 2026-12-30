import React, { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import SeoHead from '../components/SeoHead'
import SiteShell from '../components/site/SiteShell'
import {
  SDK_JS_URL, SDK_PY_URL, endpoints, envBlock, examples, openApiSpec, payloadBlock, skipBlock,
} from '../data/requestApi'

const SECTIONS = [
  ['introduction', 'How it works'],
  ['quick-start', 'Setting it up'],
  ['frameworks', 'Your framework'],
  ['configuration', 'Settings'],
  ['verify', 'Check it’s working'],
  ['troubleshooting', 'When it isn’t'],
  ['payload', 'What gets sent'],
  ['rate-limits', 'Limits'],
  ['openapi', 'The full API'],
]

const STEPS = [
  'Sign in and open Requests.',
  'Add an app. Give it a name and say which environment it is, such as production.',
  'Copy the key it gives you. It starts with pb_.',
  'Download the file for your language and put it next to your code.',
  'Add the key and the address to your environment.',
  'Add the few lines for your framework, and restart your app.',
  'Use your app for a moment, then look at Requests. The first numbers take about two minutes.',
]

const HOW_TO = {
  '@context': 'https://schema.org',
  '@type': 'HowTo',
  name: 'How to time the requests in your app with PingBEAT',
  description: 'Add one file to your app and see how long each request takes and how often it fails.',
  step: STEPS.map((text, i) => ({ '@type': 'HowToStep', position: i + 1, text })),
}

const SPEC = JSON.stringify(openApiSpec, null, 2)

function Code({ children, label, tall = false }) {
  const [said, setSaid] = useState('')
  const timer = useRef()
  useEffect(() => () => clearTimeout(timer.current), [])

  async function copy() {
    try {
      await navigator.clipboard.writeText(children)
      setSaid('Copied')
    } catch {
      setSaid('Select it to copy')
    }
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setSaid(''), 1600)
  }

  return (
    <div className="st-code">
      <div><span>{label}</span><button type="button" onClick={copy} aria-label={`Copy: ${label}`}>{said || 'Copy'}</button></div>
      <pre className={tall ? 'is-tall' : undefined} tabIndex={0}><code>{children}</code></pre>
    </div>
  )
}

function Terms({ rows, code = false }) {
  return (
    <dl className={`st-terms is-docs ${code ? 'is-code' : ''}`}>
      {rows.map(([term, body]) => <div key={term}><dt>{term}</dt><dd>{body}</dd></div>)}
    </dl>
  )
}

// The section being read is the last one whose heading has passed the top.
function useCurrentSection() {
  const [current, setCurrent] = useState(SECTIONS[0][0])
  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
      const passed = SECTIONS.filter(([id]) => document.getElementById(id)?.getBoundingClientRect().top < 160)
      setCurrent((atEnd ? SECTIONS : passed.length ? passed : SECTIONS.slice(0, 1)).at(-1)[0])
    }
    const onScroll = () => { frame = frame || requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [])
  return current
}

function ApmSdkDocs() {
  const [picked, setPicked] = useState('django')
  const current = useCurrentSection()
  const example = examples[picked]

  return (
    <SiteShell>
      <SeoHead
        title="Setup guide: time the requests in your app | PingBEAT"
        description="Add one file to a Django, FastAPI, Flask or Express app and see how long each request takes and how often it fails."
        canonical="https://www.pingbeat.in/apm/doc"
        jsonLd={HOW_TO}
      />
      <div className="lp-wrap st-docs">
        <nav className="st-docs-nav" aria-label="On this page">
          <ul>
            {SECTIONS.map(([id, label]) => (
              <li key={id}><a href={`#${id}`} aria-current={id === current ? 'true' : undefined}>{label}</a></li>
            ))}
          </ul>
        </nav>

        <div className="st-docs-body">
          <section id="introduction">
            <h1>Time the requests in your own app</h1>
            <p>
              You add one file to your app. It notes how long each request took and whether it failed, and sends the
              notes to PingBEAT every 30 seconds. You see which pages are slow and which ones break.
            </p>
            <p>
              It does this in the background, so your visitors never wait for us. If PingBEAT can’t be reached, the
              notes are dropped and your app carries on.
            </p>
          </section>

          <section id="quick-start">
            <h2>Setting it up</h2>
            <ol className="st-steps">{STEPS.map((step) => <li key={step}>{step}</li>)}</ol>
            <div id="download" className="lp-hero-actions">
              <a href={SDK_PY_URL} download className="lp-btn is-small">Download for Python</a>
              <a href={SDK_JS_URL} download className="lp-btn is-small">Download for Node</a>
            </div>
            <p>
              Each is a single file you can read before you run it. The Python one needs the <code>requests</code>{' '}
              package. The Node one needs nothing else.
            </p>
          </section>

          <section id="frameworks">
            <h2>Your framework</h2>
            <div className="st-tabs" role="group" aria-label="Framework">
              {Object.entries(examples).map(([key, e]) => (
                <button key={key} type="button" aria-pressed={key === picked} onClick={() => setPicked(key)}>{e.label}</button>
              ))}
            </div>
            {example.install && <Code label="In your project folder">{example.install}</Code>}
            <Code label={picked === 'curl' ? 'In a terminal' : 'In your app'}>{example.setup}</Code>
            {picked === 'curl' && <p>Useful for testing your key, or for sending timings from something we don’t have a file for.</p>}
          </section>

          <section id="configuration">
            <h2>Settings</h2>
            <p>
              Put these in your app’s environment and you can call <code>init()</code> with nothing in it. Keep the key
              on your server and out of your repository.
            </p>
            <Code label="Environment">{envBlock}</Code>
            <Terms
              code
              rows={[
                ['PINGBEAT_APM_API_KEY', 'The key for this app.'],
                ['PINGBEAT_APM_INGEST_URL', 'Where the timings go. It ends in /api/apm/ingest/.'],
                ['PINGBEAT_APM_TIMEOUT_SECONDS', 'How long to wait when sending. Between 2 and 5 is sensible.'],
              ]}
            />
            <h3>Leaving some requests out</h3>
            <p>Health checks and static files usually aren’t worth counting.</p>
            <Code label="Python">{skipBlock}</Code>
          </section>

          <section id="verify">
            <h2>Check it’s working</h2>
            <ol className="st-steps">
              <li>Under <a href="#frameworks">Your framework</a>, choose “By hand” and run that command with your own key.</li>
              <li>
                You should get back <code>"status": "accepted"</code>. If it says <code>"duplicate"</code>, you’ve sent
                exactly the same thing in the last 5 minutes. Change the time and send it again.
              </li>
              <li>Now use your real app for a moment.</li>
              <li>Wait about two minutes, open Requests, and choose the app.</li>
            </ol>
          </section>

          <section id="troubleshooting">
            <h2>When it isn’t</h2>
            <Terms
              rows={[
                ['Nothing shows up', 'Give it two minutes. Timings are sent every 30 seconds and added up once a minute.'],
                ['Still nothing', 'Look in your app’s log for lines that start with [pingbeat] or pingbeat:. It writes one when a key is refused or PingBEAT can’t be reached.'],
                ['The key is refused', 'It should start with pb_ and belong to that app. Making a new key stops the old one straight away.'],
                ['Error 429', 'That key is sending more than 60 times a minute. Raise flush_interval so it sends less often, or lower sample_rate.'],
                ['Pages got slower', 'The file sends in the background and shouldn’t hold anything up. If you call capture() yourself, don’t call flush() during a request.'],
                ['Too much noise', 'Use excluded_paths to skip health checks, static files and anything that polls.'],
                ['Errors look low over a long range', 'Errors are counted from the raw timings, kept for 7 days. Request counts and speeds come from summaries, kept for 90.'],
              ]}
            />
          </section>

          <section id="payload">
            <h2>What gets sent</h2>
            <p>One entry for each request, and up to 1,000 at a time. Nothing from the body of a request is included.</p>
            <Code label="Example">{payloadBlock}</Code>
            <Terms
              code
              rows={[
                ['endpoint', 'The path, such as /api/orders. Leave out anything after a question mark, which can be private.'],
                ['method', 'GET, POST, PUT, PATCH or DELETE.'],
                ['status_code', 'The status your app answered with.'],
                ['response_time_ms', 'How long it took, in milliseconds.'],
                ['timestamp', 'When it happened, in ISO 8601. UTC is easiest.'],
                ['error_message', 'Optional. What went wrong, up to 2,000 characters.'],
                ['api_key', 'Optional, beside metrics rather than in each entry. Only needed if you don’t send the X-API-Key header.'],
              ]}
            />
          </section>

          <section id="rate-limits">
            <h2>Limits</h2>
            <p>Each key can send 60 times a minute, with up to 1,000 timings each time. Every answer says where you stand.</p>
            <Terms
              code
              rows={[
                ['X-RateLimit-Limit', 'How many sends you get in each window.'],
                ['X-RateLimit-Remaining', 'How many are left in this one.'],
                ['X-RateLimit-Window', 'How long a window lasts, in seconds.'],
              ]}
            />
            <p>If you run your own copy, <code>APM_INGEST_RATE_LIMIT</code> on the server changes the limit.</p>
          </section>

          <section id="openapi">
            <h2>The full API</h2>
            <p>
              Everything on the Requests page can be read this way too. Addresses start with{' '}
              <code className="st-wrap">https://api.pingbeat.in</code>.
            </p>
            <div className="st-table-scroll">
              <table className="st-table is-api">
                <thead><tr><th scope="col">Address</th><th scope="col">What it does</th><th scope="col">Needs</th></tr></thead>
                <tbody>
                  {endpoints.map(([method, path, auth, use]) => (
                    <tr key={method + path}><td><code>{method} {path}</code></td><td>{use}</td><td>{auth}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              To try it out, copy the definition below into <a href="https://editor.swagger.io/">Swagger Editor</a> and
              choose Authorize. Use your <code>pb_</code> key for sending, and the access token from signing in for the rest.
            </p>
            <Code label="OpenAPI 3.0" tall>{SPEC}</Code>
          </section>

          <p>Ready? <Link to="/apm">Open Requests</Link></p>
        </div>
      </div>
    </SiteShell>
  )
}

export default ApmSdkDocs
