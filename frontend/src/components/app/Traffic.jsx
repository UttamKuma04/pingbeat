import React, { useState } from 'react'
import { formatWhen } from '../../utils/when'

const COLUMNS = 60

// The server sends one row per minute that had traffic. Gather those into equal
// slices of the whole period, so quiet stretches show up as gaps.
function slice(rows, hours) {
  const width = (hours * 3600000) / COLUMNS
  const start = Date.now() - hours * 3600000
  const slices = Array.from({ length: COLUMNS }, (_, i) => ({ start: start + i * width, requests: 0, errors: 0, time: 0 }))
  rows.forEach((row) => {
    const at = Math.floor((new Date(row.timestamp).getTime() - start) / width)
    const here = slices[Math.min(Math.max(at, 0), COLUMNS - 1)]
    here.requests += row.requests_count
    here.errors += (row.requests_count * row.error_rate) / 100
    here.time += row.requests_count * row.avg_response_time
  })
  return slices.map((s) => ({ ...s, errors: Math.round(s.errors), average: s.requests ? s.time / s.requests : 0 }))
}

function Columns({ slices, height, label, valueOf, parts, describe }) {
  const [hovered, setHovered] = useState(null)
  const most = Math.max(...slices.map(valueOf), 1)
  return (
    <div className="ap-columns" style={{ height }} role="img" aria-label={label} onPointerLeave={() => setHovered(null)}>
      {slices.map((s, i) => (
        <span key={i} onPointerEnter={() => setHovered(i)}>
          {parts(s).filter((part) => part.value > 0).map((part) => (
            <i key={part.key} className={part.bad ? 'is-bad' : ''} style={{ height: `max(3px, ${(part.value / most) * 100}%)` }} />
          ))}
        </span>
      ))}
      {hovered !== null && (
        <span className="ap-tip" style={{ left: `${((hovered + 0.5) / COLUMNS) * 100}%`, transform: `translateX(-${(hovered / COLUMNS) * 100}%)`, height: 'auto', bottom: '100%' }}>
          <b>{describe(slices[hovered])}</b>
          from {formatWhen(slices[hovered].start)}
        </span>
      )}
    </div>
  )
}

export default function Traffic({ rows, hours }) {
  const slices = slice(rows, hours)
  const total = slices.reduce((sum, s) => sum + s.requests, 0)
  const failed = slices.reduce((sum, s) => sum + s.errors, 0)
  const busiest = Math.max(...slices.map((s) => s.requests))
  const slowest = Math.round(Math.max(...slices.map((s) => s.average)))

  return (
    <>
      <h3 style={{ marginTop: '1.5rem' }}>Requests <span className="ap-soft">(up to {busiest.toLocaleString()} in one column)</span></h3>
      <Columns
        slices={slices}
        height="11rem"
        label={`${total.toLocaleString()} requests, about ${failed.toLocaleString()} failed`}
        valueOf={(s) => s.requests}
        parts={(s) => [{ key: 'bad', bad: true, value: s.errors }, { key: 'ok', value: s.requests - s.errors }]}
        describe={(s) => (s.requests ? `${s.requests.toLocaleString()} requests, ${s.errors.toLocaleString()} failed` : 'No requests')}
      />
      <p className="ap-key">
        <span><i className="ap-mark" />Answered</span>
        <span><i className="ap-mark is-solid-bad" />Failed, on top</span>
      </p>
      <h3 style={{ marginTop: '2rem' }}>Average answer <span className="ap-soft">(slowest column {slowest} ms)</span></h3>
      <Columns
        slices={slices}
        height="6rem"
        label={`Average answer time, ${slowest} ms at its slowest`}
        valueOf={(s) => s.average}
        parts={(s) => [{ key: 'time', value: s.average }]}
        describe={(s) => (s.requests ? `${Math.round(s.average)} ms` : 'No requests')}
      />
      <p className="ap-ticks"><span>{formatWhen(slices[0].start)}</span><span>now</span></p>
    </>
  )
}
