import React, { useEffect, useMemo, useRef, useState } from 'react'

// Half a step of padding either side, so the first check (03:00) and the last
// (03:40) are not jammed against the edges.
const START = 3 * 60 - 2.5
const END = 3 * 60 + 42.5
const DOWN_FROM = 3 * 60 + 15
const DOWN_TO = 3 * 60 + 35

const CHECKS = [241, 238, 252, null, null, null, null, 256, 244].map((ms, i) => ({ at: 180 + i * 5, ms }))

const PHASES = [
  {
    from: 3 * 60,
    tone: 'night',
    title: "It’s the middle of the night. Everything works.",
    body: 'PingBEAT asks for your checkout page every five minutes, gets it, and notes how long it took. Nobody hears a thing.',
  },
  {
    from: DOWN_FROM,
    tone: 'down',
    title: 'Then checkout stops answering.',
    body: 'The 03:15 check comes back with an error. PingBEAT opens an incident with the time and the exact reason it failed.',
  },
  {
    from: DOWN_FROM + 7,
    tone: 'down',
    title: 'One message goes out. Just one.',
    body: "It says what broke, where, and why. The next checks fail too, but your phone doesn’t buzz every five minutes while you’re trying to fix it.",
  },
  {
    from: DOWN_TO,
    tone: 'up',
    title: "You fix it, and you’re told it worked.",
    body: 'The 03:35 check gets through. The incident closes at 20 minutes, a second message says so, and the record is there for the morning.',
  },
]

const W = 1200
const H = 160
const MID = 100
const xOf = (minute) => ((minute - START) / (END - START)) * W

function buildTrace() {
  let d = `M 0 ${MID}`
  for (const { at, ms } of CHECKS) {
    const x = xOf(at)
    if (ms === null) d += ` H ${x - 5} l 5 9 l 5 -9`
    else d += ` H ${x - 26} l 9 -14 l 9 14 l 7 22 l 10 -104 l 11 100 l 8 -18`
  }
  return `${d} H ${W}`
}

const clock = (minute) => {
  const m = Math.floor(minute)
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

export default function NightStory() {
  const ref = useRef(null)
  const [progress, setProgress] = useState(0)
  const trace = useMemo(buildTrace, [])

  useEffect(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      const node = ref.current
      if (!node) return
      const rect = node.getBoundingClientRect()
      const travel = rect.height - window.innerHeight
      if (travel <= 0) return
      setProgress(Math.min(1, Math.max(0, -rect.top / travel)))
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    measure()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  const minute = START + progress * (END - START - 0.01)
  const active = PHASES.reduce((found, p, i) => (minute >= p.from ? i : found), 0)

  return (
    <section id="how-it-works" className={`lp-night is-${PHASES[active].tone}`} ref={ref} aria-label="How an outage plays out">
      <div className="lp-night-stage">
        <div className="lp-wrap lp-night-grid">
          <p className="lp-clock" aria-hidden="true">{clock(minute)}</p>
          <ol className="lp-phases">
            {PHASES.map((p, i) => (
              <li key={p.title} className={i === active ? 'is-active' : ''}>
                <span className="lp-phase-time">{clock(p.from)}</span>
                <h2>{p.title}</h2>
                <p>{p.body}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className="lp-trace" aria-hidden="true">
          <ol className="lp-trace-checks">
            {CHECKS.map((c) => (
              <li key={c.at} className={minute >= c.at ? 'is-done' : ''}>
                <b>{clock(c.at)}</b>
                <span>{c.ms ? `${c.ms} ms` : 'Error 500'}</span>
              </li>
            ))}
          </ol>
          <div className="lp-trace-line">
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
              <path d={trace} className="lp-trace-ghost" vectorEffect="non-scaling-stroke" />
              <path
                d={trace}
                className="lp-trace-live"
                vectorEffect="non-scaling-stroke"
                style={{ clipPath: `inset(-20px ${100 - progress * 100}% -20px 0)` }}
              />
            </svg>
            <span className="lp-trace-head" style={{ left: `${progress * 100}%` }} />
          </div>
        </div>
      </div>
    </section>
  )
}
