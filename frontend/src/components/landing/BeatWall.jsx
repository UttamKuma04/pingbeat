import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { useOnScreen, useReducedMotion } from './useMotion'

const STEPS = 48
const STEP_MS = 240

// `every` is how many steps pass between checks: each service has its own
// interval in the product, and here that is what gives the wall its rhythm.
const SERVICES = [
  { id: 'shop', name: 'Storefront', every: 2, offset: 0, base: 180, note: 392.0, error: 'Expected 200, got 503.' },
  { id: 'checkout', name: 'Checkout', every: 1, offset: 0, base: 240, note: 523.25, error: 'Expected 200, got 500.' },
  { id: 'login', name: 'Login', every: 4, offset: 2, base: 130, note: 329.63, error: '“Welcome back” isn’t on the page.' },
  { id: 'api', name: 'Public API', every: 2, offset: 1, base: 90, note: 440.0, error: 'Took 3,120 ms. The limit is 800 ms.' },
  { id: 'docs', name: 'Help centre', every: 8, offset: 4, base: 300, note: 261.63, error: 'No answer after 30 seconds.' },
]

// Repeatable wobble, so the first paint is the same for everyone.
function wobble(n) {
  const x = Math.sin(n * 127.1) * 43758.5453
  return x - Math.floor(x)
}

function checkAt(service, step, down) {
  if ((step + service.offset) % service.every !== 0) return null
  if (down) return { up: false, ms: null }
  const r = wobble(step * 7 + service.base)
  return { up: true, ms: Math.round(service.base * (0.72 + r * 0.6 + (r > 0.93 ? 1 : 0))) }
}

function initialState() {
  const pads = SERVICES.map((s) =>
    Array.from({ length: STEPS }, (_, i) => checkAt(s, i, s.id === 'login' && i >= 14 && i < 24))
  )
  return {
    step: STEPS,
    pads,
    down: {},
    failing: {},
    last: SERVICES.map((s, i) => [...pads[i]].reverse().find(Boolean)),
    messages: [
      { key: 'seed-up', up: true, name: 'Login', text: 'Answering again.' },
      { key: 'seed-down', up: false, name: 'Login', text: '“Welcome back” isn’t on the page.' },
    ],
  }
}

function advance(state) {
  const col = state.step % STEPS
  const failing = { ...state.failing }
  let messages = state.messages
  const last = [...state.last]

  const pads = SERVICES.map((s, i) => {
    const result = checkAt(s, state.step, state.down[s.id])
    if (result) {
      last[i] = result
      // One message when it breaks, one when it recovers, none in between.
      if (!result.up && !failing[s.id]) {
        failing[s.id] = true
        messages = [{ key: `${s.id}-${state.step}`, up: false, name: s.name, text: s.error }, ...messages]
      } else if (result.up && failing[s.id]) {
        delete failing[s.id]
        messages = [{ key: `${s.id}-${state.step}`, up: true, name: s.name, text: 'Answering again.' }, ...messages]
      }
    }
    const row = [...state.pads[i]]
    row[col] = result
    return row
  })

  return { ...state, step: state.step + 1, pads, failing, last, messages: messages.slice(0, 3) }
}

function reducer(state, action) {
  switch (action.type) {
    case 'tick': {
      let next = state
      for (let i = 0; i < (action.count || 1); i += 1) next = advance(next)
      return next
    }
    case 'set-down':
      return { ...state, down: { ...state.down, [action.id]: action.value } }
    default:
      return state
  }
}

// Left alone, the wall breaks something by itself every so often.
const SCRIPT = [
  { at: 10, id: 'checkout', value: true },
  { at: 26, id: 'checkout', value: false },
  { at: 66, id: 'api', value: true },
  { at: 82, id: 'api', value: false },
]
const SCRIPT_LENGTH = 112

function useTicker() {
  const ctxRef = useRef(null)

  const start = useCallback(() => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return false
    if (!ctxRef.current) ctxRef.current = new AudioCtx()
    ctxRef.current.resume()
    return true
  }, [])

  const play = useCallback((freq, up) => {
    const ctx = ctxRef.current
    if (!ctx) return
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const now = ctx.currentTime
    osc.type = up ? 'sine' : 'sawtooth'
    osc.frequency.value = up ? freq : 82
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(up ? 0.05 : 0.035, now + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (up ? 0.16 : 0.22))
    osc.connect(gain).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.25)
  }, [])

  useEffect(() => () => ctxRef.current?.close(), [])

  return { start, play }
}

export default function BeatWall({ children }) {
  const reduced = useReducedMotion()
  const [wallRef, visible] = useOnScreen()
  const [state, dispatch] = useReducer(reducer, undefined, initialState)
  const [paused, setPaused] = useState(false)
  const [sound, setSound] = useState(false)
  const touched = useRef(false)
  const scriptStep = useRef(0)
  const { start, play } = useTicker()

  const running = visible && !paused && !reduced

  useEffect(() => {
    if (!running) return undefined
    const timer = setInterval(() => {
      if (!touched.current) {
        const now = scriptStep.current % SCRIPT_LENGTH
        SCRIPT.filter((s) => s.at === now).forEach((s) => dispatch({ type: 'set-down', id: s.id, value: s.value }))
        scriptStep.current += 1
      }
      dispatch({ type: 'tick' })
    }, STEP_MS)
    return () => clearInterval(timer)
  }, [running])

  useEffect(() => {
    if (!sound || !running) return
    const col = (state.step - 1) % STEPS
    SERVICES.forEach((s, i) => {
      const pad = state.pads[i][col]
      if (pad) play(s.note, pad.up)
    })
  }, [state.step, state.pads, sound, running, play])

  const toggleService = (id) => {
    if (!touched.current) {
      touched.current = true
      // Hand over cleanly: whatever the script had broken comes back first.
      SERVICES.forEach((s) => s.id !== id && dispatch({ type: 'set-down', id: s.id, value: false }))
    }
    dispatch({ type: 'set-down', id, value: !state.down[id] })
    // Nothing is ticking, so run enough checks to show the result right away.
    if (reduced || paused) dispatch({ type: 'tick', count: 8 })
  }

  const toggleSound = () => {
    if (sound) setSound(false)
    else if (start()) {
      setSound(true)
      setPaused(false)
    }
  }

  const head = (state.step - 1) % STEPS

  return (
    <>
      <div className="lp-hero-top lp-wrap">
        {children}
        <div className="lp-inbox">
          <p className="lp-inbox-title">What your team gets</p>
          <ol aria-live="off">
            {state.messages.map((m) => (
              <li key={m.key} className={m.up ? 'is-up' : 'is-down'}>
                <strong>{m.name} is {m.up ? 'back up' : 'down'}</strong>
                <span>{m.text}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className={`lp-wall ${head >= STEPS / 2 ? 'is-second-half' : ''}`} ref={wallRef}>
        <div className="lp-wrap">
          <div className="lp-wall-bar">
            <p>Each bar is one check. Pull a plug and see what happens.</p>
            <div className="lp-wall-controls">
              {!reduced && (
                <>
                  <button type="button" aria-pressed={sound} onClick={toggleSound}>
                    {sound ? 'Sound off' : 'Listen to it'}
                  </button>
                  <button type="button" onClick={() => setPaused((p) => !p)}>
                    {paused ? 'Play' : 'Pause'}
                  </button>
                </>
              )}
            </div>
          </div>

          {SERVICES.map((s, i) => {
            const down = !!state.down[s.id]
            const last = state.last[i]
            return (
              <div key={s.id} className={`lp-row ${last && !last.up ? 'is-failing' : ''}`}>
                <span className="lp-row-name">{s.name}</span>
                <div className="lp-pads" aria-hidden="true">
                  {state.pads[i].map((pad, c) => {
                    const ahead = !reduced && (c - head + STEPS) % STEPS
                    const cls = [
                      'lp-pad',
                      !pad && 'is-rest',
                      pad && !pad.up && 'is-miss',
                      c === head && !reduced && 'is-head',
                      ahead > 0 && ahead < 4 && 'is-gap',
                    ].filter(Boolean).join(' ')
                    const height = pad && pad.up ? Math.min(100, 26 + pad.ms / 6.5) : undefined
                    return <i key={c} className={cls} style={height ? { height: `${height}%` } : undefined} />
                  })}
                </div>
                <span className="lp-row-last">{last?.up ? `${last.ms} ms` : 'Failed'}</span>
                <button
                  type="button"
                  className="lp-plug"
                  aria-pressed={down}
                  aria-label={down ? `Plug ${s.name} back in` : `Unplug ${s.name}`}
                  onClick={() => toggleService(s.id)}
                >
                  {down ? 'Plug in' : 'Unplug'}
                </button>
              </div>
            )
          })}
          <p className="lp-wall-note">
            A sped-up demo with made-up services. Real checks run every 5 minutes to every hour, and you choose which.
          </p>
        </div>
      </div>
    </>
  )
}
