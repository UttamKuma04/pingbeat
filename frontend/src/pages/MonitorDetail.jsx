import React, { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  createMaintenanceWindow,
  deleteMaintenanceWindow,
  deleteMonitor,
  exportLogsCsv,
  getIncidents,
  getLogs,
  getMaintenanceWindows,
  getMonitor,
  getMonitorStats,
  pauseMonitor,
  resumeMonitor,
} from '../services/api'
import DataTable from '../components/DataTable'
import ResponseChart from '../components/app/ResponseChart'
import { checkState, hasSpan, monitorState, Since, State, STATE_WORDS } from '../components/app/State'
import { Confirm, Empty, Facts, Figures, Loading, Note } from '../components/app/ui'
import { formatSpan } from '../utils/duration'
import { errorText, rowsOf } from '../utils/response'
import { daysUntil, formatWhen } from '../utils/when'
import { plainReason } from '../utils/reason'

const CHECK_COLUMNS = [
  { key: 'checked_at', header: 'When', render: (log) => formatWhen(log.checked_at) },
  { key: 'state', header: 'Result', sortValue: checkState, render: (log) => <State state={checkState(log)} /> },
  { key: 'status_code', header: 'Answer', align: 'right', render: (log) => log.status_code || '–' },
  { key: 'response_time_ms', header: 'Took', align: 'right', render: (log) => (log.response_time_ms != null ? `${Math.round(log.response_time_ms)} ms` : '–') },
  { key: 'failure_reason', header: 'Why', render: (log) => <div className="ap-cell-long" title={log.failure_reason || log.error_message}>{plainReason(log.failure_reason || log.error_message)}</div> },
]

const EMPTY_WINDOW = { label: '', start: '', end: '' }

function Certificate({ monitor }) {
  const days = daysUntil(monitor.ssl_expiry)
  const date = new Date(monitor.ssl_expiry).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <>
      {days < 0 ? 'Ran out' : 'Good until'} {date}{days >= 0 && ` (${days} ${days === 1 ? 'day' : 'days'})`}
      {monitor.ssl_issuer && <span className="ap-soft">, issued by {monitor.ssl_issuer}</span>}
    </>
  )
}

function PlannedWork({ monitorId, onChange }) {
  const [windows, setWindows] = useState([])
  const [form, setForm] = useState(EMPTY_WINDOW)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [removing, setRemoving] = useState(null)

  function load() {
    getMaintenanceWindows(monitorId).then((res) => setWindows(rowsOf(res))).catch(() => setError('We couldn’t fetch the planned work.'))
  }

  useEffect(load, [monitorId])

  const input = (name) => ({
    className: 'ap-input',
    required: true,
    value: form[name],
    onChange: (event) => setForm({ ...form, [name]: event.target.value }),
  })

  async function handleAdd(event) {
    event.preventDefault()
    if (new Date(form.end) <= new Date(form.start)) {
      setError('The end has to come after the start.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await createMaintenanceWindow({
        monitor: Number(monitorId),
        label: form.label,
        start_time: new Date(form.start).toISOString(),
        end_time: new Date(form.end).toISOString(),
      })
      setForm(EMPTY_WINDOW)
      load()
      onChange()
    } catch (err) {
      setError(errorText(err, 'That didn’t save. Try again in a moment.'))
    } finally {
      setSaving(false)
    }
  }

  async function handleRemove() {
    try {
      await deleteMaintenanceWindow(removing.id)
      load()
      onChange()
    } catch {
      setError('That wasn’t removed. Try again in a moment.')
    } finally {
      setRemoving(null)
    }
  }

  const now = new Date()

  return (
    <section className="ap-section">
      <h2>Planned work</h2>
      <p>Checks wait while you’re working, nobody gets a message, and the time doesn’t count against your uptime.</p>
      <Note bad>{error}</Note>
      <div className="ap-two">
        {windows.length === 0 ? <Empty title="Nothing planned." /> : (
          <ul className="ap-items">
            {windows.map((w) => {
              const underWay = now >= new Date(w.start_time) && now <= new Date(w.end_time)
              return (
                <li key={w.id}>
                  <div>
                    <h3>{w.label}{underWay && ' (under way)'}</h3>
                    <span className="ap-soft">{formatWhen(w.start_time)} to {formatWhen(w.end_time)}</span>
                  </div>
                  <button type="button" onClick={() => setRemoving(w)}>Remove</button>
                </li>
              )
            })}
          </ul>
        )}
        <form className="ap-stack" onSubmit={handleAdd}>
          <label className="ap-field"><span>What are you doing?</span><input {...input('label')} type="text" placeholder="Moving the database" /></label>
          <label className="ap-field"><span>From</span><input {...input('start')} type="datetime-local" /></label>
          <label className="ap-field"><span>Until</span><input {...input('end')} type="datetime-local" /></label>
          <div><button type="submit" className="ap-btn" disabled={saving}>{saving ? 'Saving' : 'Add planned work'}</button></div>
        </form>
      </div>
      {removing && (
        <Confirm title={`Remove “${removing.label}”?`} action="Remove" onConfirm={handleRemove} onClose={() => setRemoving(null)}>
          Checks and messages will carry on as normal during that time.
        </Confirm>
      )}
    </section>
  )
}

function MonitorDetail() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [monitor, setMonitor] = useState(null)
  const [logs, setLogs] = useState(null)
  const [stats, setStats] = useState(null)
  const [incidents, setIncidents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // The monitor on screen now, so a slow answer about one you have already
  // left can't overwrite it.
  const currentIdRef = useRef(id)
  currentIdRef.current = id

  function keep(request, apply, onError = () => {}) {
    return request
      .then((res) => { if (id === currentIdRef.current) apply(res) })
      .catch((err) => { if (id === currentIdRef.current) onError(err) })
  }

  function loadMonitor() {
    return keep(getMonitor(id), (res) => setMonitor(res.data), () => setMonitor(null))
  }

  useEffect(() => {
    setLoading(true)
    setLogs(null)
    setStats(null)
    setIncidents([])
    setError('')
    loadMonitor().finally(() => { if (id === currentIdRef.current) setLoading(false) })
    keep(getLogs(id), (res) => setLogs(rowsOf(res)), () => setLogs([]))
    keep(getMonitorStats(id), (res) => setStats(res.data))
    keep(getIncidents(), (res) => setIncidents(rowsOf(res).filter((incident) => incident.monitor === Number(id))))
  }, [id])

  async function togglePaused() {
    setBusy(true)
    setError('')
    try {
      const res = await (monitor.is_active ? pauseMonitor(id) : resumeMonitor(id))
      setMonitor(res.data)
    } catch {
      setError('That didn’t go through. Try again in a moment.')
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete() {
    setBusy(true)
    try {
      await deleteMonitor(id)
      navigate('/dashboard')
    } catch {
      setError('It wasn’t deleted. Try again in a moment.')
      setDeleting(false)
      setBusy(false)
    }
  }

  async function handleDownload() {
    setError('')
    try {
      const res = await exportLogsCsv(id)
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }))
      link.download = `pingbeat_logs_${monitor.name.replace(/\s+/g, '_')}.csv`
      link.click()
      URL.revokeObjectURL(link.href)
    } catch {
      setError('The download didn’t work. Try again in a moment.')
    }
  }

  if (loading) return <Loading>Opening the monitor</Loading>
  if (!monitor) {
    return (
      <>
        <h1>We couldn’t open that monitor.</h1>
        <p style={{ marginTop: '1rem' }}>It may have been deleted. <Link to="/dashboard" className="ap-link">Back to your monitors</Link></p>
      </>
    )
  }

  const state = monitorState(monitor)
  const tone = state === 'down' ? 'is-down' : state === 'up' ? '' : 'is-quiet'
  const round = (value) => (value == null ? null : Math.round(value))
  const latest = logs?.[0]
  const reason = state === 'down' && plainReason(latest?.failure_reason || latest?.error_message)

  return (
    <>
      <section className={`ap-now ${tone}`}>
        <h1>{monitor.name}</h1>
        <p>
          <strong>{STATE_WORDS[state]}</strong>{hasSpan(monitor) && <> for <Since start={monitor.status_changed_at} /></>}
          {reason && `. ${reason}.`}
        </p>
        <div className="ap-now-row">
          <a className="ap-link" href={monitor.url} target="_blank" rel="noopener noreferrer" style={{ overflowWrap: 'anywhere' }}>{monitor.url}</a>
          <div className="ap-actions">
            <button type="button" className="ap-btn" disabled={busy} onClick={togglePaused}>{monitor.is_active ? 'Pause' : 'Start checking again'}</button>
            <Link to={`/monitors/${id}/edit`} className="ap-btn is-plain">Edit</Link>
          </div>
        </div>
      </section>

      <Note bad>{error}</Note>
      {latest?.ssl_warning && (
        <Note bad>
          The certificate runs out in {latest.ssl_days_remaining} {latest.ssl_days_remaining === 1 ? 'day' : 'days'}. After that, browsers will warn people away.
        </Note>
      )}

      <Figures
        items={[
          ['uptime, last 24 hours', stats?.sla?.['24h'], '%'],
          ['last 7 days', stats?.sla?.['7d'], '%'],
          ['last 30 days', stats?.sla?.['30d'], '%'],
          ['usual answer today', round(stats?.latency?.avg), 'ms'],
          ['quickest', round(stats?.latency?.min), 'ms'],
          ['slowest', round(stats?.latency?.max), 'ms'],
        ]}
      />

      <section className="ap-section">
        <h2>How long it took to answer</h2>
        {logs === null ? <Loading>Fetching the checks</Loading> : <ResponseChart logs={logs} />}
      </section>

      <div className="ap-two">
        <section className="ap-section">
          <h2>Outages</h2>
          {incidents.length === 0 ? <Empty title="None on record." /> : (
            <ul className="ap-items">
              {incidents.map((incident) => (
                <li key={incident.id}>
                  <div>
                    <h3>{formatWhen(incident.started_at)}</h3>
                    {incident.error_message && <span className="ap-soft" title={incident.error_message}>{plainReason(incident.error_message)}</span>}
                  </div>
                  {incident.resolved_at
                    ? <span>back after {formatSpan(incident.duration_seconds || 0)}</span>
                    : <span className="ap-bad">down for <Since start={incident.started_at} /></span>}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="ap-section">
          <h2>What it checks</h2>
          <Facts
            rows={[
              ['Every', formatSpan(monitor.interval_seconds)],
              ['Expects', `${monitor.http_method} answers ${monitor.expected_status}`],
              ['Gives up after', formatSpan(monitor.timeout_seconds)],
              (monitor.assert_keyword || monitor.keyword) && ['Has to say', `“${monitor.assert_keyword || monitor.keyword}”`],
              monitor.assert_max_response_time_ms != null && ['Has to answer in', `${monitor.assert_max_response_time_ms} ms`],
              monitor.ssl_expiry && ['Certificate', <Certificate monitor={monitor} />],
              monitor.tags && ['Tags', monitor.tags],
              ['Last checked', formatWhen(monitor.last_checked)],
            ].filter(Boolean)}
          />
        </section>
      </div>

      <PlannedWork monitorId={id} onChange={loadMonitor} />

      <section className="ap-section">
        <div className="ap-head">
          <h2>The last 50 checks</h2>
          <button type="button" className="ap-link" onClick={handleDownload}>Download all of them as a spreadsheet</button>
        </div>
        {logs === null
          ? <Loading>Fetching the checks</Loading>
          : <DataTable columns={CHECK_COLUMNS} rows={logs} pageSize={25} defaultSortDir="desc" emptyTitle="No checks yet. The first one runs shortly." />}
      </section>

      <section className="ap-section">
        <h2>Stop watching this</h2>
        <p>Deleting it also deletes its checks and outages. If you only need a break, pause it.</p>
        <button type="button" className="ap-btn is-plain" style={{ marginTop: '1rem' }} onClick={() => setDeleting(true)}>Delete {monitor.name}</button>
      </section>

      {deleting && (
        <Confirm title={`Delete ${monitor.name}?`} action="Delete it" busy={busy} onConfirm={handleDelete} onClose={() => setDeleting(false)}>
          Every check and outage goes with it, and it can’t be brought back.
        </Confirm>
      )}
    </>
  )
}

export default MonitorDetail
