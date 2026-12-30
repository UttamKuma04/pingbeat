import React, { useState } from 'react'
import { checkState } from './State'
import { formatWhen } from '../../utils/when'

const HEIGHT = '15rem'

// 1, 2, 2.5 or 5 times a power of ten: an axis that ends on a round number.
function roundUp(value) {
  const power = 10 ** Math.floor(Math.log10(value))
  return [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= value)
}

// How long each check took, oldest first. Misses break the line and get a
// hollow bar of their own, because a miss has no answer time to plot.
export default function ResponseChart({ logs }) {
  const [hovered, setHovered] = useState(null)
  const checks = [...logs].reverse().filter((log) => checkState(log) !== 'maintenance')
  if (checks.length < 2) return <p className="ap-empty">The chart starts after the second check.</p>

  const times = checks.map((log) => new Date(log.checked_at).getTime())
  const start = times[0]
  const span = times[times.length - 1] - start || 1
  const top = roundUp(Math.max(...checks.map((log) => log.response_time_ms || 0), 10))
  const points = checks.map((log, i) => ({
    log,
    // Kept in from the ends, so a miss there stays inside the chart.
    x: 1 + ((times[i] - start) / span) * 98,
    y: log.is_up && log.response_time_ms != null ? 100 - (log.response_time_ms / top) * 100 : null,
  }))
  const path = points
    .map((p, i) => (p.y === null ? '' : `${i > 0 && points[i - 1].y !== null ? 'L' : 'M'}${p.x} ${p.y}`))
    .join('')

  function handleMove(event) {
    const box = event.currentTarget.getBoundingClientRect()
    const x = ((event.clientX - box.left) / box.width) * 100
    setHovered(points.reduce((best, p) => (Math.abs(p.x - x) < Math.abs(best.x - x) ? p : best)))
  }

  const misses = points.filter((p) => !p.log.is_up)

  return (
    <div className="ap-chart">
      <div style={{ position: 'relative', height: HEIGHT, marginLeft: '4rem' }} onPointerMove={handleMove} onPointerLeave={() => setHovered(null)}>
        {[top, top / 2, 0].map((value, i) => (
          <span key={value} className="ap-chart-y" style={{ left: '-4rem', top: `${i * 50}%` }}>{value} ms</span>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ height: '100%' }} role="img"
          aria-label={`Answer times for ${checks.length} checks, ${misses.length} missed. The table below has every value.`}>
          {[0, 50, 100].map((y) => <path key={y} d={`M0 ${y}H100`} className="ap-chart-grid" />)}
          <path d={path} className="ap-chart-line" />
        </svg>
        {misses.map((p) => <span key={p.log.id} className="ap-chart-miss" style={{ left: `${p.x}%`, width: `min(0.72rem, ${75 / checks.length}%)` }} />)}
        {hovered && (
          <>
            <span className="ap-chart-cursor" style={{ left: `${hovered.x}%` }} />
            <span className="ap-tip" style={{ left: `${hovered.x}%`, top: '0.5rem', transform: `translateX(-${hovered.x}%)` }}>
              <b>{hovered.log.is_up ? `${Math.round(hovered.log.response_time_ms)} ms` : 'Missed'}</b>
              {formatWhen(hovered.log.checked_at)}
            </span>
          </>
        )}
      </div>
      <div className="ap-ticks" style={{ marginLeft: '4rem' }}>
        <span>{formatWhen(checks[0].checked_at)}</span>
        <span>{formatWhen(checks[checks.length - 1].checked_at)}</span>
      </div>
      {misses.length > 0 && <p className="ap-key" style={{ marginLeft: '4rem' }}><span><i className="ap-mark is-down" />Missed check</span></p>}
    </div>
  )
}
