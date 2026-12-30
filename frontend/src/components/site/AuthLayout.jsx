import React, { useEffect } from 'react'
import BrandLogo from '../BrandLogo'
import '../../pages/landing.css'
import '../../pages/site.css'

const ROWS = 7
const STEPS = 12
const MISS = '3-8'

// The form, beside a small wall of checks being played left to right.
function AuthLayout({ title, aside, children }) {
  useEffect(() => { window.scrollTo(0, 0) }, [])

  return (
    <div className="lp st-auth">
      <main className="st-auth-form">
        <BrandLogo to="/" />
        <div>
          <h1>{title}</h1>
          {children}
        </div>
      </main>
      <aside className="st-auth-side">
        <div className="st-auth-pads" aria-hidden="true">
          {Array.from({ length: ROWS * STEPS }, (_, i) => {
            const row = Math.floor(i / STEPS)
            const step = i % STEPS
            const miss = `${row}-${step}` === MISS
            return <i key={i} className={miss ? 'is-miss' : undefined} style={{ '--step': step, '--h': `${55 + ((row * 7 + step * 13) % 9) * 5}%` }} />
          })}
        </div>
        <p>{aside}</p>
      </aside>
    </div>
  )
}

export function Field({ label, hint, ...input }) {
  return (
    <label className="st-field">
      <span>{label}</span>
      <input required {...input} />
      {hint && <small>{hint}</small>}
    </label>
  )
}

export default AuthLayout
