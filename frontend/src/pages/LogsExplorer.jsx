import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { getLogs, getMonitors } from '../services/api'
import DataTable from '../components/DataTable'
import { checkState, State, STATE_WORDS } from '../components/app/State'
import Select from '../components/app/Select'
import { Facts, Loading, Note, Panel } from '../components/app/ui'
import { rowsOf } from '../utils/response'
import { formatWhen } from '../utils/when'
import { plainReason } from '../utils/reason'

const ANY = { search: '', monitor: '', state: '', code: '', slowest: 0 }
const SLOWEST = 10000

const COLUMNS = [
  { key: 'checked_at', header: 'When', render: (log) => formatWhen(log.checked_at) },
  { key: 'monitor_name', header: 'Monitor', render: (log) => <strong>{log.monitor_name}</strong> },
  { key: 'state', header: 'Result', render: (log) => <State state={log.state} /> },
  { key: 'status_code', header: 'Answer', align: 'right', render: (log) => log.status_code || '–' },
  { key: 'response_time_ms', header: 'Took', align: 'right', render: (log) => (log.response_time_ms != null ? `${Math.round(log.response_time_ms)} ms` : '–') },
  { key: 'reason', header: 'Why', render: (log) => <div className="ap-cell-long">{log.reason}</div> },
]

function LogsExplorer() {
  const [logs, setLogs] = useState([])
  const [monitors, setMonitors] = useState([])
  const [filters, setFilters] = useState(ANY)
  const [opened, setOpened] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    getMonitors().then((res) => setMonitors(rowsOf(res))).catch(() => {})
  }, [])

  // The server answers with the newest 50, so picking a monitor asks again to
  // get 50 of its own rather than its share of the first 50.
  useEffect(() => {
    let current = true
    setLoading(true)
    getLogs(filters.monitor)
      .then((res) => {
        if (!current) return
        setLogs(rowsOf(res))
        setError('')
      })
      .catch(() => { if (current) setError('We couldn’t fetch the checks. Reload to try again.') })
      .finally(() => { if (current) setLoading(false) })
    return () => { current = false }
  }, [filters.monitor])

  const rows = useMemo(() => {
    const names = Object.fromEntries(monitors.map((m) => [m.id, m.name]))
    return logs.map((log) => ({
      ...log,
      monitor_name: names[log.monitor] || `Monitor ${log.monitor}`,
      state: checkState(log),
      raw: log.failure_reason || log.error_message || '',
      reason: plainReason(log.failure_reason || log.error_message),
    }))
  }, [logs, monitors])

  const needle = filters.search.trim().toLowerCase()
  const shown = useMemo(() => rows.filter((log) => {
    if (needle && !`${log.monitor_name} ${log.reason} ${log.raw} ${log.region || ''}`.toLowerCase().includes(needle)) return false
    if (filters.state && log.state !== filters.state) return false
    if (filters.code && String(log.status_code || '').charAt(0) !== filters.code) return false
    return (log.response_time_ms || 0) >= filters.slowest
  }), [rows, needle, filters.state, filters.code, filters.slowest])

  const set = (name) => (event) => setFilters({ ...filters, [name]: event.target.value })
  const count = (state) => rows.filter((log) => log.state === state).length
  const changed = Object.keys(ANY).some((key) => filters[key] !== ANY[key])

  return (
    <>
      <h1>Every check, as it happened</h1>
      <p className="ap-soft" style={{ marginTop: '0.6rem', maxWidth: '42rem' }}>
        The newest 50. Pick a monitor to see its own last 50, or open the monitor to download everything it has.
      </p>
      <Note bad>{error}</Note>

      <div className="ap-head" style={{ marginTop: '2rem' }}>
        <div className="ap-tabs" role="group" aria-label="Result">
          {[['', 'All'], ['up', 'Up'], ['down', 'Down'], ['maintenance', 'Planned work']].map(([key, label]) => (
            <button key={label} type="button" aria-pressed={filters.state === key} onClick={() => setFilters({ ...filters, state: key })}>
              {label} {key ? count(key) : rows.length}
            </button>
          ))}
        </div>
        <div className="ap-filters">
          <input type="search" className="ap-input is-auto" value={filters.search} onChange={set('search')} placeholder="Words in the reason" aria-label="Search the checks" />
          <Select className="ap-input is-auto" value={filters.monitor} onChange={set('monitor')} aria-label="Monitor">
            <option value="">Any monitor</option>
            {monitors.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </Select>
          <Select className="ap-input is-auto" value={filters.code} onChange={set('code')} aria-label="Answer code">
            <option value="">Any answer</option>
            <option value="2">200s, fine</option>
            <option value="3">300s, moved</option>
            <option value="4">400s, refused</option>
            <option value="5">500s, broken</option>
          </Select>
        </div>
      </div>

      <div className="ap-actions" style={{ marginTop: '1.25rem' }}>
        <label className="ap-actions">
          <span>{filters.slowest ? `Took ${filters.slowest} ms or longer` : 'However long it took'}</span>
          <input type="range" min="0" max={SLOWEST} step="100" value={filters.slowest} onChange={(event) => setFilters({ ...filters, slowest: Number(event.target.value) })} />
        </label>
        {changed && <button type="button" className="ap-link" onClick={() => setFilters(ANY)}>Clear filters</button>}
      </div>

      {loading
        ? <Loading>Fetching the checks</Loading>
        : !error && <DataTable columns={COLUMNS} rows={shown} pageSize={25} defaultSortDir="desc" onRowClick={setOpened} emptyTitle={rows.length ? 'No check fits that.' : 'No checks yet.'} />}

      {opened && (
        <Panel title="One check" side onClose={() => setOpened(null)}>
          <h2>{opened.monitor_name}</h2>
          <Facts
            rows={[
              ['When', new Date(opened.checked_at).toLocaleString()],
              ['Result', STATE_WORDS[opened.state]],
              ['Answer', opened.status_code || 'none'],
              ['Took', opened.response_time_ms != null ? `${opened.response_time_ms} ms` : 'no answer'],
              ['Why', opened.reason || 'nothing went wrong'],
              ['Checked from', opened.region || 'default'],
              opened.ssl_days_remaining != null && ['Certificate', `${opened.ssl_days_remaining} days left`],
            ].filter(Boolean)}
          />
          <details style={{ margin: '1.25rem 0' }}>
            <summary className="ap-link">Raw record</summary>
            <pre className="ap-code" style={{ marginTop: '0.75rem' }}>{JSON.stringify(logs.find((log) => log.id === opened.id), null, 2)}</pre>
          </details>
          <div className="ap-actions">
            <Link to={`/monitors/${opened.monitor}`} className="ap-btn">Open the monitor</Link>
            <button type="button" className="ap-link" onClick={() => setOpened(null)}>Close</button>
          </div>
        </Panel>
      )}
    </>
  )
}

export default LogsExplorer
