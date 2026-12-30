import React, { useState } from 'react'

const DAYS = 30
const SERVICES = [
  { name: 'Online ordering', bad: { 11: 'down for 20 minutes' } },
  { name: 'Table bookings', bad: {} },
  { name: 'Gift cards', bad: { 4: 'down for 1 hour 5 minutes', 5: 'down for 10 minutes' } },
]

const dayName = (i) => (i === DAYS - 1 ? 'Today' : i === DAYS - 2 ? 'Yesterday' : `${DAYS - 1 - i} days ago`)

// Modelled on the public page at /status/:slug.
export default function StatusSpecimen() {
  const [hover, setHover] = useState(null)

  return (
    <figure className="lp-status">
      <div className="lp-status-url">pingbeat.in/status/harbour-coffee</div>
      <div className="lp-status-body">
        <p className="lp-status-title">Harbour Coffee</p>
        <p className="lp-status-now">All systems operational</p>
        {SERVICES.map((s, row) => (
          <div className="lp-status-row" key={s.name}>
            <div className="lp-status-head">
              <span>{s.name}</span>
              <span className="lp-status-day">
                {hover?.row === row
                  ? `${dayName(hover.day)}: ${s.bad[hover.day] || 'no problems'}`
                  : 'Operational'}
              </span>
            </div>
            <div className="lp-status-days" onMouseLeave={() => setHover(null)} aria-hidden="true">
              {Array.from({ length: DAYS }, (_, day) => (
                <i
                  key={day}
                  className={s.bad[day] ? 'is-bad' : ''}
                  style={{ animationDelay: `${day * 18}ms` }}
                  onMouseEnter={() => setHover({ row, day })}
                />
              ))}
            </div>
          </div>
        ))}
        <div className="lp-status-foot"><span>30 days ago</span><span>Today</span></div>
      </div>
      <figcaption>A made-up café, showing what your customers would see.</figcaption>
    </figure>
  )
}
