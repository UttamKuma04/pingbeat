import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  createApmApplication,
  deleteApmApplication,
  getApmAnalytics,
  getApmApplications,
  getApmEndpoints,
  getApmErrors,
  getApmTraffic,
  rotateApmApplicationKey,
} from '../services/api'
import DataTable from '../components/DataTable'
import Traffic from '../components/app/Traffic'
import Select from '../components/app/Select'
import { Confirm, Empty, Figures, Loading, Note, Panel } from '../components/app/ui'
import { countOf, errorText, rowsOf } from '../utils/response'
import { formatWhen } from '../utils/when'

const MAX_API_KEYS = 5
const PERIODS = [['1', 'Hour'], ['6', '6 hours'], ['24', 'Day'], ['168', 'Week']]
const PERIOD_WORDS = { 1: 'the last hour', 6: 'the last 6 hours', 24: 'the last day', 168: 'the last week' }
const ENVIRONMENTS = ['production', 'staging', 'development']

const ms = (value) => `${Math.round(value || 0).toLocaleString()} ms`
const percent = (value) => `${value || 0}%`

const ENDPOINT_COLUMNS = [
  { key: 'endpoint', header: 'Page or route', render: (row) => <div className="ap-cell-long"><strong>{row.endpoint}</strong></div> },
  { key: 'requests_count', header: 'Requests', align: 'right', render: (row) => row.requests_count.toLocaleString() },
  { key: 'avg_response_time', header: 'Average', align: 'right', render: (row) => ms(row.avg_response_time) },
  { key: 'p95_latency', header: 'Slowest 1 in 20', align: 'right', render: (row) => ms(row.p95_latency) },
  { key: 'error_rate', header: 'Failed', align: 'right', render: (row) => <span className={row.error_rate > 0 ? 'ap-bad' : ''}>{percent(row.error_rate)}</span> },
]

const ERROR_COLUMNS = [
  { key: 'endpoint', header: 'Page or route', render: (row) => <div className="ap-cell-long"><strong>{row.endpoint}</strong></div> },
  { key: 'status_code', header: 'Answer', align: 'right' },
  { key: 'count', header: 'Times', align: 'right', render: (row) => row.count.toLocaleString() },
  { key: 'last_seen', header: 'Last seen', align: 'right', render: (row) => formatWhen(row.last_seen) },
]

function maskKey(key = '') {
  return key ? `${key.startsWith('pb_') ? 'pb_' : ''}••••••••${key.slice(-4)}` : 'hidden'
}

function firstRequest(key) {
  return [
    'curl -X POST "https://api.pingbeat.in/api/apm/ingest/" \\',
    `  -H "X-API-Key: ${key || 'pb_your_api_key_here'}" \\`,
    '  -H "Content-Type: application/json" \\',
    `  -d '{"metrics":[{"endpoint":"/hello","method":"GET","status_code":200,"response_time_ms":42,"timestamp":"${new Date().toISOString()}"}]}'`,
  ].join('\n')
}

function NewApp({ onCreated, onClose }) {
  const [form, setForm] = useState({ name: '', environment: 'production' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    if (!form.name.trim()) return
    setSaving(true)
    try {
      const res = await createApmApplication(form)
      onCreated(res.data)
    } catch (err) {
      setError(errorText(err, 'That didn’t save. Try again in a moment.'))
      setSaving(false)
    }
  }

  return (
    <Panel title="Add an app" onClose={onClose}>
      <h2>Add an app</h2>
      <p className="ap-soft" style={{ marginTop: '0.5rem' }}>You’ll get a key for it. The app uses the key to report how long each request took.</p>
      <Note bad>{error}</Note>
      <form onSubmit={handleSubmit}>
        <label className="ap-field">
          <span>Name</span>
          <input className="ap-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required autoFocus placeholder="Shop" />
        </label>
        <label className="ap-field">
          <span>Which copy of it?</span>
          <Select className="ap-input" value={form.environment} onChange={(e) => setForm({ ...form, environment: e.target.value })}>
            {ENVIRONMENTS.map((name) => <option key={name}>{name}</option>)}
          </Select>
        </label>
        <div className="ap-actions">
          <button type="submit" className="ap-btn" disabled={saving}>{saving ? 'Saving' : 'Add it'}</button>
          <button type="button" className="ap-link" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Panel>
  )
}

function ApmDashboard() {
  const [apps, setApps] = useState(null)
  const [appCount, setAppCount] = useState(0)
  const [appId, setAppId] = useState('')
  const [hours, setHours] = useState('24')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [adding, setAdding] = useState(false)
  const [asking, setAsking] = useState(null) // { action: 'rotate' | 'delete', app }
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState('')
  const requestIdRef = useRef(0)

  const params = useMemo(() => (appId ? { hours, application_id: appId } : { hours }), [hours, appId])
  const full = appCount >= MAX_API_KEYS
  const app = apps?.find((item) => String(item.id) === appId)

  useEffect(() => {
    getApmApplications()
      .then((res) => {
        const rows = rowsOf(res)
        setApps(rows)
        setAppCount(countOf(res))
        if (rows.length > 0) setAppId(String(rows[0].id))
      })
      .catch(() => {
        setApps([])
        setError('We couldn’t fetch your apps. Reload to try again.')
      })
  }, [])

  useEffect(() => {
    if (!apps) return
    // Ignore an answer about an app or period that is no longer selected.
    const requestId = ++requestIdRef.current
    setData(null)
    Promise.all([getApmAnalytics(params), getApmEndpoints(params), getApmTraffic(params), getApmErrors(params)])
      .then(([summary, endpoints, traffic, errors]) => {
        if (requestId !== requestIdRef.current) return
        setData({ summary: summary.data, endpoints: rowsOf(endpoints), traffic: rowsOf(traffic), errors: errors.data })
        setError('')
      })
      .catch(() => {
        if (requestId === requestIdRef.current) setError('We couldn’t fetch the requests. Reload to try again.')
      })
  }, [params, apps === null])

  async function copyKey(key) {
    try {
      await navigator.clipboard.writeText(key)
      setCopied(key)
      setTimeout(() => setCopied(''), 1500)
    } catch {
      setError('Your browser didn’t allow copying.')
    }
  }

  async function runAsked() {
    const { action, app: target } = asking
    setBusy(true)
    try {
      if (action === 'rotate') {
        const res = await rotateApmApplicationKey(target.id)
        setApps((items) => items.map((item) => (item.id === target.id ? res.data : item)))
      } else {
        await deleteApmApplication(target.id)
        const left = apps.filter((item) => item.id !== target.id)
        setApps(left)
        setAppCount((count) => Math.max(count - 1, 0))
        if (String(target.id) === appId) setAppId(left[0] ? String(left[0].id) : '')
      }
      setError('')
    } catch (err) {
      setError(errorText(err, 'That didn’t go through. Try again in a moment.'))
    } finally {
      setBusy(false)
      setAsking(null)
    }
  }

  function handleCreated(created) {
    setApps((items) => [created, ...items])
    setAppCount((count) => count + 1)
    setAppId(String(created.id))
    setAdding(false)
    setError('')
  }

  if (!apps) return <Loading>Fetching your apps</Loading>

  const total = data?.summary.total_requests || 0
  const adder = adding && <NewApp onCreated={handleCreated} onClose={() => setAdding(false)} />

  if (apps.length === 0) {
    return (
      <>
        <Note bad>{error}</Note>
        {!error && (
          <section className="ap-now">
            <h1>Find out which pages are slow.</h1>
            <p>Monitors look at your site from outside. This looks from inside: a small library in your app times every request and reports back.</p>
            <div className="ap-now-row">
              <div className="ap-actions">
                <button type="button" className="ap-btn" onClick={() => setAdding(true)}>Add your app</button>
                <Link to="/apm/doc" className="ap-link">How it works</Link>
              </div>
            </div>
          </section>
        )}
        {adder}
      </>
    )
  }

  return (
    <>
      <div className="ap-head">
        <div className="ap-tabs" role="group" aria-label="Period">
          {PERIODS.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={hours === value} onClick={() => setHours(value)}>{label}</button>
          ))}
        </div>
        <Select className="ap-input is-auto" value={appId} onChange={(e) => setAppId(e.target.value)} aria-label="App">
          <option value="">All apps together</option>
          {apps.map((item) => <option key={item.id} value={item.id}>{item.name}, {item.environment}</option>)}
        </Select>
      </div>

      <Note bad>{error}</Note>
      {!data && !error && <Loading>Counting requests</Loading>}

      {data && total === 0 && (
        <section className="ap-now is-quiet" style={{ marginTop: '1.75rem' }}>
          <h1>No requests in {PERIOD_WORDS[hours]}.</h1>
          <p>If {app ? app.name : 'your app'} isn’t set up yet, <Link to="/apm/doc" className="ap-link">follow the guide</Link>. To see that the key works, send one request by hand. It shows up here in a minute or two.</p>
          <pre className="ap-code" style={{ marginTop: '1.25rem' }}>{firstRequest(app?.api_key)}</pre>
        </section>
      )}

      {data && total > 0 && (
        <>
          <section className={`ap-now ${data.summary.error_rate > 5 ? 'is-down' : ''}`} style={{ marginTop: '1.75rem' }}>
            <h1>{app ? app.name : 'Your apps'} answered {total.toLocaleString()} {total === 1 ? 'request' : 'requests'} in {PERIOD_WORDS[hours]}.</h1>
            <p>
              {data.summary.error_rate > 0 ? `${percent(data.summary.error_rate)} of them failed.` : 'None of them failed.'} The average answer took {ms(data.summary.average_response_time)}.
            </p>
          </section>
          <Figures
            items={[
              ['slowest 1 in 20, in the worst minute', Math.round(data.summary.p95_latency).toLocaleString(), 'ms'],
              ['slowest 1 in 100, in the worst minute', Math.round(data.summary.p99_latency).toLocaleString(), 'ms'],
              [`Apdex: 1 means every answer came within ${data.summary.apdex_threshold_ms} ms`, data.summary.apdex_score?.toFixed(2)],
              ['failed requests', data.errors.total_errors.toLocaleString()],
            ]}
          />

          <section className="ap-section">
            <h2>Over {PERIOD_WORDS[hours]}</h2>
            <Traffic rows={data.traffic} hours={Number(hours)} />
          </section>

          <section className="ap-section">
            <h2>Page by page</h2>
            <p>The 25 busiest. Pick a heading to sort by it.</p>
            <DataTable columns={ENDPOINT_COLUMNS} rows={data.endpoints} rowKey={(row) => row.endpoint} defaultSortKey="requests_count" defaultSortDir="desc" pageSize={10} />
          </section>

          <section className="ap-section">
            <h2>What failed</h2>
            {data.errors.error_groups.length === 0 ? <Empty title="Nothing did." /> : (
              <DataTable columns={ERROR_COLUMNS} rows={data.errors.error_groups} rowKey={(row) => `${row.status_code} ${row.endpoint}`} defaultSortKey="count" defaultSortDir="desc" pageSize={10} />
            )}
            {data.errors.recent_errors?.length > 0 && (
              <>
                <h3 style={{ marginTop: '2rem' }}>Latest messages</h3>
                <ul className="ap-items">
                  {data.errors.recent_errors.map((row, i) => (
                    <li key={i}>
                      <div><strong>{row.error_message}</strong><br /><span className="ap-soft">{row.endpoint}, {row.status_code}</span></div>
                      <span className="ap-soft">{formatWhen(row.timestamp)}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </>
      )}

      <section className="ap-section">
        <div className="ap-head">
          <div>
            <h2>Your apps</h2>
            <p>{appCount} of {MAX_API_KEYS}. Each has its own key, so keep them out of public code.</p>
          </div>
          <button type="button" className="ap-btn" disabled={full} onClick={() => setAdding(true)}>Add an app</button>
        </div>
        <ul className="ap-items">
          {apps.map((item) => (
            <li key={item.id} className={String(item.id) === appId ? 'is-current' : ''}>
              <div>
                <button type="button" className="ap-pick" aria-pressed={String(item.id) === appId} onClick={() => setAppId(String(item.id))}><h3>{item.name}</h3></button>
                <p className="ap-soft ap-small">
                  {item.environment}. {item.last_seen ? `Last heard from ${formatWhen(item.last_seen)}.` : 'Not heard from yet.'}
                </p>
              </div>
              <code className="ap-small">{maskKey(item.api_key)}</code>
              <div className="ap-actions">
                <button type="button" onClick={() => copyKey(item.api_key)}>{copied === item.api_key ? 'Copied' : 'Copy key'}</button>
                <button type="button" onClick={() => setAsking({ action: 'rotate', app: item })}>Replace key</button>
                <button type="button" onClick={() => setAsking({ action: 'delete', app: item })}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {adder}
      {asking && (
        <Confirm
          title={asking.action === 'rotate' ? `Replace the key for ${asking.app.name}?` : `Delete ${asking.app.name}?`}
          action={asking.action === 'rotate' ? 'Replace it' : 'Delete it'}
          busy={busy}
          onConfirm={runAsked}
          onClose={() => setAsking(null)}
        >
          {asking.action === 'rotate'
            ? 'The old key stops working straight away. The app goes quiet here until you give it the new one.'
            : 'Every request it has reported goes too, and it can’t be brought back.'}
        </Confirm>
      )}
    </>
  )
}

export default ApmDashboard
