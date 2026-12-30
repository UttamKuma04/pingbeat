import React from 'react'
import { checkState, STATE_WORDS } from './State'
import { formatWhen } from '../../utils/when'

function describe(log) {
  const state = checkState(log)
  const took = log.response_time_ms != null ? `, ${Math.round(log.response_time_ms)} ms` : ''
  return `${formatWhen(log.checked_at)}: ${STATE_WORDS[state].toLowerCase()}${state === 'up' ? took : ''}`
}

// The last checks of one monitor as a strip, newest on the right. Height is how
// long the answer took; a miss is hollow and full height.
export default function Beats({ logs = [], slots = 40 }) {
  const shown = logs.slice(0, slots).reverse()
  const slowest = Math.max(...shown.map((log) => log.response_time_ms || 0), 1)
  const misses = shown.filter((log) => checkState(log) === 'down').length
  const label = shown.length
    ? `Last ${shown.length} checks, ${misses === 0 ? 'none missed' : `${misses} missed`}`
    : 'No checks yet'

  return (
    <div className="ap-beats" style={{ '--slots': slots }} role="img" aria-label={label}>
      {Array.from({ length: slots - shown.length }, (_, i) => <i key={`rest-${i}`} className="is-rest" />)}
      {shown.map((log, i) => (
        <i
          key={log.id}
          className={`is-${checkState(log)}`}
          title={describe(log)}
          style={{ '--n': i, height: `${20 + 80 * Math.sqrt((log.response_time_ms || 0) / slowest)}%` }}
        />
      ))}
    </div>
  )
}
