import React, { useEffect, useState } from 'react'
import { useOnScreen, useReducedMotion } from '../landing/useMotion'

const STEP_MS = 3200

// `at` is where the pulse is on the line: 0 is PingBEAT, 1 is your site.
const STEPS = [
  { title: 'Its turn comes round', at: 0, up: 'Every monitor has its own timer. This one has run down.' },
  { title: 'It opens the address', at: 1, up: 'The same way a visitor would, from outside your network.' },
  {
    title: 'It reads the answer',
    at: 0,
    up: 'Your page came back in 240 ms, with the phrase you asked for on it.',
    down: 'Nothing came back in the time you allowed. It stops waiting.',
  },
  {
    title: 'It writes that down',
    at: 0,
    up: 'The time, the answer and how long it took go on the record.',
    down: 'The time and the reason go on the record.',
  },
  {
    title: 'It looks at last time',
    at: 0,
    up: 'Last time it was up. This time it’s up. Nothing has changed.',
    down: 'Last time it was up. This time it’s down. That’s news.',
  },
  {
    title: 'It decides whether to bother you',
    at: 0,
    up: 'Nothing changed, so it stays quiet and starts the timer again.',
    down: 'It opens an incident and sends you a message. The next one comes when the site is back.',
  },
]

function CheckLife() {
  const reduced = useReducedMotion()
  const [ref, onScreen] = useOnScreen()
  const [step, setStep] = useState(0)
  const [down, setDown] = useState(false)
  const [playing, setPlaying] = useState(true)
  const { at, ...current } = STEPS[step]
  const running = playing && onScreen && !reduced

  useEffect(() => {
    if (!running) return undefined
    const timer = setTimeout(() => setStep((s) => (s + 1) % STEPS.length), STEP_MS)
    return () => clearTimeout(timer)
  }, [running, step])

  function choose(next) {
    setDown(next)
    setStep(0)
    setPlaying(true)
  }

  return (
    <section className={`st-life ${down ? 'is-down' : ''}`} ref={ref}>
      <div className="lp-wrap">
        <div className="st-life-head">
          <h2>One check, start to finish</h2>
          <div className="lp-wall-controls" role="group" aria-label="How is the site doing?">
            <button type="button" aria-pressed={!down} onClick={() => choose(false)}>Site is fine</button>
            <button type="button" aria-pressed={down} onClick={() => choose(true)}>Site is down</button>
          </div>
        </div>

        <div className="st-life-stage" aria-hidden="true">
          <span className="st-life-end">PingBEAT</span>
          <span className="st-life-line">
            {!(down && step >= 2) && <i style={{ left: `${at * 100}%` }} />}
          </span>
          <span className="st-life-end is-site">{down ? 'No answer' : 'Your site'}</span>
          <span className="st-life-record">
            {Array.from({ length: 15 }, (_, i) => <b key={i} />)}
            <b className={`${step >= 3 ? 'is-written' : 'is-blank'} ${step === 4 ? 'is-compared' : ''}`} />
          </span>
          <span className={`st-life-message ${step === 5 ? 'is-sent' : ''}`}>
            {down ? 'Your site is down. It didn’t answer in time.' : 'No message'}
          </span>
        </div>

        <ol className="st-life-steps">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <button type="button" aria-current={i === step ? 'step' : undefined} onClick={() => { setStep(i); setPlaying(false) }}>
                {s.title}
              </button>
            </li>
          ))}
        </ol>
        <p className="st-life-say" aria-live={playing ? 'off' : 'polite'}>{(down && current.down) || current.up}</p>
      </div>
    </section>
  )
}

export default CheckLife
