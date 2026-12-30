import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { getAnalytics, getIncidents, getMonitors } from '../services/api'
import DataTable from '../components/DataTable'
import { monitorState, State } from '../components/app/State'
import Select from '../components/app/Select'
import { Empty, Figures, Loading, Note } from '../components/app/ui'
import { formatSpan } from '../utils/duration'
import { rowsOf } from '../utils/response'
import { formatWhen } from '../utils/when'

const COLUMNS = [
  { key: 'name', header: 'Monitor', render: (m) => <Link to={`/monitors/${m.id}`} className="ap-link">{m.name}</Link> },
  { key: 'state', header: 'Now', sortValue: monitorState, render: (m) => <State state={monitorState(m)} /> },
  { key: 'last_response_time', header: 'Last answer', align: 'right', render: (m) => (m.last_response_time != null ? `${Math.round(m.last_response_time)} ms` : '–') },
  { key: 'outages', header: 'Outages', align: 'right' },
  { key: 'last_checked', header: 'Checked', align: 'right', render: (m) => formatWhen(m.last_checked) },
]

const SPEEDS = [
  ['under 100 ms', 0, 100],
  ['100 to 250 ms', 100, 250],
  ['250 to 500 ms', 250, 500],
  ['500 ms to 1 second', 500, 1000],
  ['over 1 second', 1000, Infinity],
]

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const HOURS = Array.from({ length: 24 }, (_, hour) => hour)
const dayOf = (incident) => (new Date(incident.started_at).getDay() + 6) % 7
const hourOf = (incident) => new Date(incident.started_at).getHours()
const clock = (hour) => `${String(hour).padStart(2, '0')}:00`
const outages = (n) => (n === 0 ? 'no outages' : n === 1 ? '1 outage' : `${n} outages`)

function Bars({ rows }) {
  const most = Math.max(...rows.map((row) => row.value), 1)
  return (
    <ul className="ap-bars">
      {rows.map((row) => (
        <li key={row.key}>
          <span>{row.label}</span>
          <i className={row.value ? '' : 'is-none'} style={{ width: `${(row.value / most) * 100}%` }} />
          <span>{row.text}</span>
        </li>
      ))}
    </ul>
  )
}

function WhenItBreaks({ incidents, mode }) {
  if (mode === 'weekday') {
    return <Bars rows={DAYS.map((day, i) => {
      const value = incidents.filter((x) => dayOf(x) === i).length
      return { key: day, label: day, value, text: value }
    })} />
  }

  const lines = mode === 'matrix' ? DAYS : ['']
  const cells = lines.map((_, d) => HOURS.map((h) => incidents.filter((x) => hourOf(x) === h && (mode === 'hour' || dayOf(x) === d)).length))
  const most = Math.max(...cells.flat(), 1)

  return (
    <div className={`ap-heat is-${mode}`}>
      {lines.map((day, d) => (
        <div key={day} className="ap-heat-row">
          {day && <span>{day.slice(0, 3)}</span>}
          {cells[d].map((n, h) => (
            <i
              key={h}
              className={n ? 'is-hit' : ''}
              style={n ? { '--heat': `${25 + 75 * (n / most)}%` } : undefined}
              title={`${day ? `${day} ` : ''}${clock(h)}: ${outages(n)}`}
            >
              {mode === 'hour' && n > 0 && n}
            </i>
          ))}
        </div>
      ))}
      <p className="ap-ticks"><span>midnight</span><span>6 am</span><span>noon</span><span>6 pm</span><span>11 pm</span></p>
    </div>
  )
}

function Analytics() {
  const [metrics, setMetrics] = useState(null)
  const [incidents, setIncidents] = useState([])
  const [monitors, setMonitors] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tag, setTag] = useState('')
  const [mode, setMode] = useState('hour')

  useEffect(() => {
    Promise.all([getAnalytics(), getIncidents(), getMonitors()])
      .then(([analyticsRes, incidentsRes, monitorsRes]) => {
        setMetrics(analyticsRes.data)
        setIncidents(rowsOf(incidentsRes))
        setMonitors(rowsOf(monitorsRes).map((m) => ({ ...m, tagList: (m.tags || '').split(',').map((t) => t.trim()).filter(Boolean) })))
      })
      .catch(() => setError('We couldn’t fetch your figures. Reload to try again.'))
      .finally(() => setLoading(false))
  }, [])

  const chosen = useMemo(() => monitors
    .filter((m) => !tag || m.tagList.includes(tag))
    .map((m) => ({ ...m, outages: incidents.filter((i) => i.monitor === m.id).length })), [incidents, monitors, tag])

  if (loading) return <Loading>Adding things up</Loading>
  if (error) return <><h1>Trends</h1><Note bad>{error}</Note></>
  if (monitors.length === 0) {
    return (
      <>
        <h1>Trends</h1>
        <Empty title="There’s nothing to add up yet.">
          <Link to="/monitors/new" className="ap-btn">Add a monitor</Link>
        </Empty>
      </>
    )
  }

  const tags = [...new Set(monitors.flatMap((m) => m.tagList))].sort()
  const ids = new Set(chosen.map((m) => m.id))
  const outagesHere = incidents.filter((i) => ids.has(i.monitor))
  const closed = outagesHere.filter((i) => i.duration_seconds != null)
  const average = closed.reduce((sum, i) => sum + i.duration_seconds, 0) / (closed.length || 1)
  const answers = chosen.map((m) => m.last_response_time).filter((ms) => ms != null)
  const slowest = metrics.slowest_monitors.filter((m) => ids.has(m.id))
  const checked = monitors.some((m) => m.last_checked)

  return (
    <>
      <div className="ap-head">
        <h1>{checked ? `Up ${metrics.overall_sla}% of the last 7 days` : 'Waiting for the first checks'}</h1>
        {tags.length > 0 && (
          <label className="ap-actions">
            <span>Only show</span>
            <Select className="ap-input is-auto" value={tag} onChange={(e) => setTag(e.target.value)}>
              <option value="">everything</option>
              {tags.map((t) => <option key={t}>{t}</option>)}
            </Select>
          </label>
        )}
      </div>

      <Figures
        items={[
          ['average answer, last 7 days', metrics.avg_response_time ? Math.round(metrics.avg_response_time) : null, 'ms'],
          [`of ${metrics.total_monitors} monitors running`, metrics.active_monitors],
          [metrics.active_incidents_count === 1 ? 'open incident' : 'open incidents', metrics.active_incidents_count],
        ]}
      />
      {tag && <p className="ap-small ap-soft" style={{ marginTop: '1rem' }}>The figures above cover every monitor. Everything below is only “{tag}”.</p>}

      <section className="ap-section">
        <div className="ap-head">
          <h2>When things break</h2>
          <div className="ap-tabs" role="group" aria-label="Group by">
            {[['hour', 'Hour'], ['weekday', 'Day'], ['matrix', 'Both']].map(([key, label]) => (
              <button key={key} type="button" aria-pressed={mode === key} onClick={() => setMode(key)}>{label}</button>
            ))}
          </div>
        </div>
        {outagesHere.length === 0 ? <Empty title="No outages on record." /> : (
          <>
            <p className="ap-soft">
              {outagesHere.length === 1 ? 'One outage' : `Your last ${outagesHere.length} outages`}, by when they started in your time.
              {closed.length > 0 && ` They took ${formatSpan(average)} to fix on average.`}{' '}
              <Link to="/incidents" className="ap-link">See each one</Link>
            </p>
            <WhenItBreaks incidents={outagesHere} mode={mode} />
          </>
        )}
      </section>

      <div className="ap-two">
        <section className="ap-section">
          <h2>Slowest to answer</h2>
          <p>Average over the last 7 days.</p>
          {slowest.length === 0 ? <Empty title="No answers to compare yet." /> : (
            <Bars rows={slowest.map((m) => ({
              key: m.id,
              label: <Link to={`/monitors/${m.id}`} className="ap-link">{m.name}</Link>,
              value: m.avg_latency,
              text: `${Math.round(m.avg_latency)} ms`,
            }))} />
          )}
        </section>
        <section className="ap-section">
          <h2>How fast is everything?</h2>
          <p>Monitors by their latest answer.</p>
          <Bars rows={SPEEDS.map(([label, from, to]) => {
            const value = answers.filter((ms) => ms >= from && ms < to).length
            return { key: label, label, value, text: value }
          })} />
        </section>
      </div>

      <section className="ap-section">
        <h2>Side by side</h2>
        <DataTable columns={COLUMNS} rows={chosen} pageSize={10} />
      </section>
    </>
  )
}

export default Analytics
