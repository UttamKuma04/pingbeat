import React, { useMemo, useState } from 'react'
import { useOnScreen } from './useMotion'

const COUNT = 200
const MAX_MS = 2000
const W = 1200
const H = 320
const R = 5
const FLOOR = H - 8

function seeded(seed) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

// Sample data: most requests sit around `typical`, a few drag out to `worst`.
const ENDPOINTS = [
  { path: '/search', typical: 270, spread: 330, slowShare: 0.075, worst: 1820, seed: 11 },
  { path: '/basket', typical: 210, spread: 220, slowShare: 0, worst: 640, seed: 29 },
  { path: '/checkout', typical: 460, spread: 460, slowShare: 0.09, worst: 1850, seed: 47 },
]

function simulate({ typical, spread, slowShare, worst, seed }) {
  const rand = seeded(seed)
  const times = Array.from({ length: COUNT }, () => {
    if (rand() < slowShare) return Math.round(typical * 2 + rand() * (worst - typical * 2))
    const bell = (rand() + rand() + rand()) / 3 - 0.5
    return Math.round(Math.max(30, typical + bell * 2 * spread))
  }).sort((a, b) => a - b)

  // Drop each dot into the column its time belongs to and stack upwards.
  const columns = {}
  const dots = times.map((ms) => {
    const col = Math.round((ms / MAX_MS) * (W / (R * 2 + 2)))
    columns[col] = (columns[col] || 0) + 1
    return { ms, x: col * (R * 2 + 2), y: FLOOR - (columns[col] - 0.5) * (R * 2 + 2) }
  })

  const average = Math.round(times.reduce((a, b) => a + b, 0) / COUNT)
  const p95 = times[Math.ceil(COUNT * 0.95) - 1]
  return { dots, average, p95, slowest: times[COUNT - 1] }
}

const seconds = (ms) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)} seconds` : `${ms} ms`)

export default function RequestSwarm() {
  const data = useMemo(() => ENDPOINTS.map((e) => ({ ...e, ...simulate(e) })), [])
  const [index, setIndex] = useState(0)
  const [seen, setSeen] = useState(false)
  const [ref, visible] = useOnScreen('-15% 0px')
  if (visible && !seen) setSeen(true)

  const current = data[index]

  return (
    <div className="lp-swarm" ref={ref}>
      <div className="lp-swarm-tabs" role="group" aria-label="Pick a page to look at">
        {data.map((e, i) => (
          <button key={e.path} type="button" aria-pressed={i === index} onClick={() => setIndex(i)}>
            {e.path}
          </button>
        ))}
      </div>

      <p className="lp-swarm-read" aria-live="polite">
        {current.p95 < current.average * 2 ? (
          <>
            Nothing to fix here. The average is {current.average} ms, and 19 out of 20 requests finish within{' '}
            <strong>{seconds(current.p95)}</strong>.
          </>
        ) : (
          <>
            The average is {current.average} ms, which sounds fine. But 1 request in 20 takes longer than{' '}
            <strong>{seconds(current.p95)}</strong>, and the slowest took {seconds(current.slowest)}.
          </>
        )}
      </p>

      <div className="lp-swarm-plot">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`200 sample requests to ${current.path}, placed by how long each one took, from 0 to 2 seconds.`}>
          {current.dots.map((d, i) => (
            <circle
              key={i}
              r={R}
              className={d.ms > current.p95 ? 'is-slow' : ''}
              style={{
                transform: seen ? `translate(${d.x}px, ${d.y}px)` : `translate(${d.x}px, -20px)`,
                transitionDelay: `${(i % 40) * 9}ms`,
              }}
            >
              <title>{`${d.ms} ms`}</title>
            </circle>
          ))}
          <line x1="0" x2={W} y1={H - 1} y2={H - 1} className="lp-swarm-axis" />
        </svg>
        <span className="lp-swarm-mark" style={{ left: `${(current.p95 / MAX_MS) * 100}%` }}>
          <em>1 in 20 is slower than this</em>
        </span>
      </div>
      <div className="lp-swarm-ticks" aria-hidden="true">
        <span>0</span><span>0.5 s</span><span>1 s</span><span>1.5 s</span><span>2 s</span>
      </div>
      <p className="lp-small">Each dot is one request. Sample data.</p>
    </div>
  )
}
