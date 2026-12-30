import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { getIncidents } from '../services/api'
import DataTable from '../components/DataTable'
import { Since } from '../components/app/State'
import Select from '../components/app/Select'
import { Empty, Figures, Loading, Note } from '../components/app/ui'
import { formatSpan } from '../utils/duration'
import { rowsOf } from '../utils/response'
import { formatWhen } from '../utils/when'
import { plainReason } from '../utils/reason'

const SEEN_KEY = 'pinbeat_seen_incidents'
const DAY = 86400000
const DAYS_SHOWN = 30

const nameOf = (incident) => incident.monitor_name || `Monitor ${incident.monitor}`

function Length({ incident }) {
  if (!incident.resolved_at) return <span className="ap-bad"><Since start={incident.started_at} /> so far</span>
  return formatSpan(incident.duration_seconds || 0)
}

const COLUMNS = [
  { key: 'monitor_name', header: 'Monitor', render: (row) => <Link to={`/monitors/${row.monitor}`} className="ap-link">{nameOf(row)}</Link> },
  { key: 'started_at', header: 'Went down', render: (row) => formatWhen(row.started_at) },
  { key: 'resolved_at', header: 'Came back', render: (row) => (row.resolved_at ? formatWhen(row.resolved_at) : 'not yet') },
  {
    key: 'duration_seconds',
    header: 'Lasted',
    align: 'right',
    sortValue: (row) => (row.resolved_at ? row.duration_seconds || 0 : (Date.now() - new Date(row.started_at)) / 1000),
    render: (row) => <Length incident={row} />,
  },
  { key: 'error_message', header: 'Why', render: (row) => <div className="ap-cell-long" title={row.error_message}>{plainReason(row.error_message)}</div> },
]

// One line per monitor, with each outage where and as long as it happened.
function Calendar({ incidents }) {
  const end = Date.now()
  const start = end - DAYS_SHOWN * DAY
  const recent = incidents.filter((i) => new Date(i.resolved_at || end).getTime() > start)
  const names = [...new Set(recent.map(nameOf))]
  if (names.length === 0) return <Empty title={`Nothing went down in the last ${DAYS_SHOWN} days.`} />

  return (
    <div className="ap-spans">
      {names.map((name) => (
        <div key={name} className="ap-span-row">
          <span>{name}</span>
          <div>
            {recent.filter((i) => nameOf(i) === name).map((i) => {
              const from = Math.max(new Date(i.started_at).getTime(), start)
              const to = i.resolved_at ? new Date(i.resolved_at).getTime() : end
              const length = i.resolved_at ? formatSpan(i.duration_seconds || 0) : 'still down'
              return (
                <i
                  key={i.id}
                  title={`${formatWhen(i.started_at)}, ${length}`}
                  style={{ left: `${((from - start) / (end - start)) * 100}%`, width: `${((to - from) / (end - start)) * 100}%` }}
                />
              )
            })}
          </div>
        </div>
      ))}
      <div className="ap-span-row">
        <span />
        <p className="ap-ticks"><span>{DAYS_SHOWN} days ago</span><span>now</span></p>
      </div>
    </div>
  )
}

function IncidentsPage() {
  const [incidents, setIncidents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [monitor, setMonitor] = useState('')
  const [seen, setSeen] = useState(() => (localStorage.getItem(SEEN_KEY) || '').split(',').filter(Boolean).map(Number))

  useEffect(() => {
    getIncidents()
      .then((res) => setIncidents(rowsOf(res)))
      .catch(() => setError('We couldn’t fetch your incidents. Reload to try again.'))
      .finally(() => setLoading(false))
  }, [])

  const rows = useMemo(() => incidents.filter((i) => {
    if (status && (status === 'open') !== !i.resolved_at) return false
    return !monitor || nameOf(i) === monitor
  }), [incidents, monitor, status])

  function markSeen(id) {
    // Keep only incidents that are still open, so the list can't grow forever.
    const next = [...seen, id].filter((item) => incidents.some((i) => i.id === item && !i.resolved_at))
    localStorage.setItem(SEEN_KEY, next.join(','))
    setSeen(next)
  }

  if (loading) return <Loading>Fetching your incidents</Loading>

  const open = incidents.filter((i) => !i.resolved_at)
  const closed = incidents.filter((i) => i.resolved_at)
  const names = [...new Set(incidents.map(nameOf))].sort()
  const today = new Date().toDateString()
  const average = closed.reduce((sum, i) => sum + (i.duration_seconds || 0), 0) / (closed.length || 1)
  const longest = Math.max(0, ...closed.map((i) => i.duration_seconds || 0))

  return (
    <>
      <h1>{error ? 'Incidents' : open.length === 0 ? 'Nothing is down right now.' : open.length === 1 ? 'One thing is down.' : `${open.length} things are down.`}</h1>
      <Note bad>{error}</Note>

      {open.length > 0 && (
        <ul className="ap-alarms">
          {open.map((i) => (
            <li key={i.id} className={seen.includes(i.id) ? 'is-seen' : ''}>
              <div>
                <h2>{nameOf(i)}</h2>
                <p>{plainReason(i.error_message) || 'It stopped answering'}.</p>
                <p>Since {formatWhen(i.started_at)}</p>
              </div>
              <strong><Since start={i.started_at} /></strong>
              <div className="ap-actions">
                <Link to={`/monitors/${i.monitor}`} className="ap-btn">Open the monitor</Link>
                {seen.includes(i.id)
                  ? <span>Seen</span>
                  : <button type="button" className="ap-link" onClick={() => markSeen(i.id)} title="Only remembered in this browser">Mark as seen</button>}
              </div>
            </li>
          ))}
        </ul>
      )}

      {incidents.length > 0 && (
        <>
          <Figures
            items={[
              ['fixed today', closed.filter((i) => new Date(i.resolved_at).toDateString() === today).length],
              ['average time to come back', closed.length ? formatSpan(average) : null],
              ['longest outage', closed.length ? formatSpan(longest) : null],
            ]}
          />

          <section className="ap-section">
            <h2>The last {DAYS_SHOWN} days</h2>
            <Calendar incidents={incidents} />
          </section>

          <section className="ap-section">
            <div className="ap-head">
              <h2>Every outage</h2>
              <div className="ap-filters">
                <Select className="ap-input is-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
                  <option value="">Open and fixed</option>
                  <option value="open">Still open</option>
                  <option value="fixed">Fixed</option>
                </Select>
                <Select className="ap-input is-auto" value={monitor} onChange={(e) => setMonitor(e.target.value)} aria-label="Monitor">
                  <option value="">Any monitor</option>
                  {names.map((name) => <option key={name}>{name}</option>)}
                </Select>
              </div>
            </div>
            <DataTable columns={COLUMNS} rows={rows} defaultSortKey="started_at" defaultSortDir="desc" pageSize={12} emptyTitle="No outage fits that." />
          </section>
        </>
      )}
      {incidents.length === 0 && !error && (
        <p className="ap-soft" style={{ marginTop: '1rem', maxWidth: '40rem' }}>
          No outages on record. When a check fails, it will be listed here with the reason and how long it lasted.
        </p>
      )}
    </>
  )
}

export default IncidentsPage
