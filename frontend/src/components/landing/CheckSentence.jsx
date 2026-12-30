import React, { useState } from 'react'

const OPTIONS = {
  every: ['5 minutes', '10 minutes', '30 minutes', 'hour'],
  text: ['Place order', 'Your basket', 'Sold out'],
  limit: [800, 400, 2000],
  where: ['on Slack', 'on Discord', 'by email', 'through your own webhook'],
}

const LABELS = {
  every: 'How often',
  text: 'Text to look for',
  limit: 'Slowest you will accept',
  where: 'Where to send the message',
}

const TOOK = 612
const SCALE = 2200
const ON_PAGE = ['Place order', 'Your basket']
const limitText = (ms) => (ms >= 1000 ? `${ms / 1000} seconds` : `${ms} ms`)

export default function CheckSentence() {
  const [pick, setPick] = useState({ every: 0, text: 0, limit: 0, where: 0 })
  const [run, setRun] = useState(0)

  const value = (key) => OPTIONS[key][pick[key]]
  const cycle = (key) => {
    setPick((p) => ({ ...p, [key]: (p[key] + 1) % OPTIONS[key].length }))
    setRun((r) => r + 1)
  }

  const token = (key, shown) => (
    <button
      type="button"
      className="lp-token"
      onClick={() => cycle(key)}
      aria-label={`${LABELS[key]}: ${shown}. Press to change.`}
    >
      {shown}
    </button>
  )

  const limit = value('limit')
  const textOk = ON_PAGE.includes(value('text'))
  const fastOk = TOOK <= limit
  // The product stops at the first rule that fails, in this order.
  const verdict = !textOk
    ? `Down: “${value('text')}” isn’t on the page.`
    : !fastOk
      ? `Down: it took ${TOOK} ms and you allow ${limitText(limit)}.`
      : 'Up: it said the right thing, in good time.'
  const where = value('where')
  const consequence = textOk && fastOk
    ? 'Nothing gets sent. The result goes in the log.'
    : `You hear about it ${where}.`

  return (
    <div className="lp-check">
      <p className="lp-sentence">
        Every {token('every', value('every'))}, open the checkout page. It should say{' '}
        {token('text', `“${value('text')}”`)} and answer within {token('limit', limitText(limit))}. If it
        doesn’t, tell us {token('where', where)}.
      </p>

      <div className="lp-run" key={run}>
        <div className="lp-run-track" aria-hidden="true">
          <span className={`lp-run-bar ${fastOk ? '' : 'is-over'}`} style={{ width: `${(TOOK / SCALE) * 100}%` }} />
          <span className="lp-run-took" style={{ left: `${(TOOK / SCALE) * 100}%` }}>{TOOK} ms</span>
          <span className="lp-run-limit" style={{ left: `${(limit / SCALE) * 100}%` }}>
            <em>your limit</em>
          </span>
        </div>
        <p className={`lp-verdict ${textOk && fastOk ? 'is-up' : 'is-down'}`} role="status">
          <strong>{verdict}</strong> {consequence}
        </p>
      </div>
    </div>
  )
}
