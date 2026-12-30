import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { bulkActionMonitors, getAnalytics, getIncidents, getLogs, getMonitors } from '../services/api'
import Beats from '../components/app/Beats'
import { hasSpan, monitorState, Since, State, STATE_WORDS } from '../components/app/State'
import Select from '../components/app/Select'
import { Confirm, Empty, Figures, Loading, Note } from '../components/app/ui'
import { formatSpan } from '../utils/duration'
import { notificationPermission, readPreferences, savePreference, VIEWS } from '../utils/preferences'
import { rowsOf } from '../utils/response'
import { daysUntil, formatWhen } from '../utils/when'
import { plainReason } from '../utils/reason'

const ORDER = { down: 0, maintenance: 1, unknown: 2, paused: 3, up: 4 }

const SORTS = {
  status: ['Problems first', (a, b) => ORDER[a.state] - ORDER[b.state]],
  name: ['By name', (a, b) => a.name.localeCompare(b.name)],
  response: ['Slowest first', (a, b) => (b.last_response_time || 0) - (a.last_response_time || 0)],
  last_checked: ['Last checked', (a, b) => new Date(b.last_checked || 0) - new Date(a.last_checked || 0)],
  created: ['Newest first', (a, b) => new Date(b.created_at) - new Date(a.created_at)],
}

const ROWS_AT_ONCE = 25

function tagsOf(monitor) {
  return (monitor.tags || '').split(',').map((tag) => tag.trim()).filter(Boolean)
}

function headline(monitors) {
  const named = (state) => monitors.filter((m) => m.state === state)
  const down = named('down')
  const up = named('up')
  const active = monitors.filter((m) => m.state !== 'paused')

  if (down.length === 1) return `${down[0].name} is down.`
  if (down.length === 2) return `${down[0].name} and ${down[1].name} are down.`
  if (down.length > 2) return `${down.length} of your monitors are down.`
  if (active.length === 0) return 'Everything is paused.'
  if (up.length === 0) return named('maintenance').length ? 'Planned work is under way.' : 'Waiting for the first check.'
  if (up.length < active.length) return `${up.length} of ${active.length} are up.`
  return up.length === 1 ? `${up[0].name} is up.` : `All ${up.length} are up.`
}

function story(monitors, incidents) {
  const down = monitors.find((m) => m.state === 'down')
  if (down) {
    const open = incidents.find((i) => i.monitor === down.id && !i.resolved_at)
    if (!open) return ''
    const reason = open.error_message ? ` ${plainReason(open.error_message)}.` : ''
    return `${down.name} went down ${formatWhen(open.started_at)}.${reason}`
  }
  const last = incidents.find((i) => i.resolved_at)
  if (!last) return 'No outages on record.'
  const length = last.duration_seconds != null ? ` It lasted ${formatSpan(last.duration_seconds)}.` : ''
  return `The last outage was on ${last.monitor_name}, ${formatWhen(last.started_at)}.${length}`
}

function notifyChanges(monitors, before) {
  if (notificationPermission() !== 'granted' || !readPreferences().notify) return
  monitors.forEach((m) => {
    const was = before[m.id]
    if (was === undefined || was === m.state) return
    if (m.state === 'down') {
      new Notification(`${m.name} is down`, {
        body: m.last_status_code ? `${m.url} answered ${m.last_status_code}` : `${m.url} didn’t answer`,
        icon: '/favicon.svg',
      })
    } else if (m.state === 'up' && was === 'down') {
      new Notification(`${m.name} is back up`, { body: m.url, icon: '/favicon.svg' })
    }
  })
}

// Keeps its own clock so the once-a-second tick doesn't redraw the page.
function Refresher({ seconds, onRefresh }) {
  const [left, setLeft] = useState(seconds)
  const leftRef = useRef(seconds)

  const refresh = useCallback(() => {
    leftRef.current = seconds
    setLeft(seconds)
    onRefresh()
  }, [onRefresh, seconds])

  useEffect(() => {
    const timer = setInterval(() => {
      leftRef.current -= 1
      if (leftRef.current <= 0) refresh()
      else setLeft(leftRef.current)
    }, 1000)
    return () => clearInterval(timer)
  }, [refresh])

  return (
    <>
      <span>
        Updates in {left} sec. <button type="button" className="ap-link" onClick={refresh}>Update now</button>
      </span>
      <span className="ap-now-sweep" style={{ transform: `scaleX(${1 - left / seconds})` }} aria-hidden="true" />
    </>
  )
}

// The recent checks behind each strip. A monitor is asked about again only
// when it has been checked since the last time.
function useRecentChecks(monitors) {
  const [checks, setChecks] = useState({})
  const asked = useRef({})

  useEffect(() => {
    monitors.forEach((m) => {
      if (!m.last_checked || asked.current[m.id] === m.last_checked) return
      asked.current[m.id] = m.last_checked
      getLogs(m.id)
        .then((res) => setChecks((all) => ({ ...all, [m.id]: rowsOf(res) })))
        .catch(() => { delete asked.current[m.id] })
    })
  }, [monitors])

  return checks
}

function Dashboard() {
  const [monitors, setMonitors] = useState([])
  const [analytics, setAnalytics] = useState(null)
  const [incidents, setIncidents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [search, setSearch] = useState('')
  const [stateFilter, setStateFilter] = useState('')
  const [tag, setTag] = useState('')
  const [sortBy, setSortBy] = useState('status')
  const [limit, setLimit] = useState(ROWS_AT_ONCE)
  const [{ view, refresh: refreshSeconds }, setPreferences] = useState(readPreferences)

  const [selectedIds, setSelectedIds] = useState([])
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [permission, setPermission] = useState(notificationPermission)

  const statesRef = useRef({})
  // Stops a manual refresh and a timed one from overlapping, where the last
  // answer to arrive would win whichever was asked for last.
  const fetchingRef = useRef(false)
  const checks = useRecentChecks(monitors)

  const load = useCallback(async () => {
    if (fetchingRef.current) return
    fetchingRef.current = true
    const [monitorsRes, analyticsRes, incidentsRes] = await Promise.allSettled([getMonitors(), getAnalytics(), getIncidents()])
    if (analyticsRes.status === 'fulfilled') setAnalytics(analyticsRes.value.data)
    if (incidentsRes.status === 'fulfilled') setIncidents(rowsOf(incidentsRes.value))
    if (monitorsRes.status === 'fulfilled') {
      const next = rowsOf(monitorsRes.value).map((m) => ({ ...m, state: monitorState(m) }))
      notifyChanges(next, statesRef.current)
      statesRef.current = Object.fromEntries(next.map((m) => [m.id, m.state]))
      setMonitors(next)
      setError('')
    } else {
      setError('We couldn’t fetch your monitors. This page will try again by itself.')
    }
    setLoading(false)
    fetchingRef.current = false
  }, [])

  useEffect(() => { load() }, [load])

  function changeView(next) {
    savePreference('view', next)
    setPreferences(readPreferences())
  }

  function toggle(id) {
    setSelectedIds((ids) => (ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]))
  }

  async function runBulk(action) {
    setBusy(true)
    setError('')
    try {
      await bulkActionMonitors(selectedIds, action)
      setSelectedIds([])
      load()
    } catch {
      setError('That didn’t go through. Try again in a moment.')
    } finally {
      setBusy(false)
      setConfirming(false)
    }
  }

  if (loading) return <Loading>Listening to your monitors</Loading>

  if (monitors.length === 0) {
    return (
      <>
        <Note bad>{error}</Note>
        {!error && (
          <section className="ap-now is-quiet">
            <h1>Nothing is being watched yet.</h1>
            <p>Start with the page you’d least like to lose. All it needs is the address, and you can change everything else later.</p>
            <div className="ap-now-row">
              <Link to="/monitors/new" className="ap-btn">Add your first monitor</Link>
            </div>
          </section>
        )}
      </>
    )
  }

  const tags = [...new Set(monitors.flatMap(tagsOf))].sort()
  const count = (state) => monitors.filter((m) => m.state === state).length
  const needle = search.trim().toLowerCase()
  const matching = monitors
    .filter((m) => `${m.name} ${m.url}`.toLowerCase().includes(needle))
    .filter((m) => !stateFilter || m.state === stateFilter)
    .filter((m) => !tag || tagsOf(m).includes(tag))
    .sort(SORTS[sortBy][1])
  const shown = matching.slice(0, limit)
  const shownIds = shown.map((m) => m.id)
  const allShownSelected = shownIds.length > 0 && shownIds.every((id) => selectedIds.includes(id))
  const filtered = needle || stateFilter || tag

  const checked = monitors.some((m) => m.last_checked)
  const expiring = monitors.filter((m) => m.ssl_expiry && daysUntil(m.ssl_expiry) >= 0 && daysUntil(m.ssl_expiry) <= 30).length
  const tone = count('down') ? 'is-down' : count('up') ? '' : 'is-quiet'

  function toggleShown() {
    setSelectedIds((ids) => (allShownSelected ? ids.filter((id) => !shownIds.includes(id)) : [...new Set([...ids, ...shownIds])]))
  }

  const openCount = incidents.filter((i) => !i.resolved_at).length

  return (
    <>
      <section className={`ap-now ${tone}`}>
        <h1 aria-live="polite">{headline(monitors)}</h1>
        <p>{story(monitors, incidents)}</p>
        <div className="ap-now-row">
          <Link to="/monitors/new" className="ap-btn">Add a monitor</Link>
          <Refresher seconds={refreshSeconds} onRefresh={load} />
        </div>
      </section>

      <Note bad>{error}</Note>

      <Figures
        items={[
          ['uptime, last 7 days', checked ? analytics?.overall_sla : null, '%'],
          ['average answer, last 7 days', analytics?.avg_response_time ? Math.round(analytics.avg_response_time) : null, 'ms'],
          [openCount === 1 ? 'open incident' : 'open incidents', openCount],
          [expiring === 1 ? 'certificate ends within 30 days' : 'certificates end within 30 days', expiring],
          ['paused', count('paused')],
        ]}
      />

      <section className="ap-section">
        <div className="ap-head">
          <div className="ap-tabs" role="group" aria-label="Show">
            {[['', 'All'], ['up', 'Up'], ['down', 'Down'], ['paused', 'Paused']].map(([key, label]) => (
              <button key={label} type="button" aria-pressed={stateFilter === key} onClick={() => setStateFilter(key)}>
                {label} {key ? count(key) : monitors.length}
              </button>
            ))}
          </div>
          <div className="ap-filters">
            <input
              type="search"
              className="ap-input is-auto"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name or address"
              aria-label="Filter by name or address"
            />
            {tags.length > 0 && (
              <Select className="ap-input is-auto" value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Tag">
                <option value="">Any tag</option>
                {tags.map((t) => <option key={t}>{t}</option>)}
              </Select>
            )}
            <Select className="ap-input is-auto" value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Order">
              {Object.entries(SORTS).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}
            </Select>
            <Select className="ap-input is-auto" value={view} onChange={(e) => changeView(e.target.value)} aria-label="Layout">
              {VIEWS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </Select>
          </div>
        </div>

        {shown.length === 0 ? (
          <Empty title="No monitor fits that.">
            <button type="button" className="ap-link" onClick={() => { setSearch(''); setStateFilter(''); setTag('') }}>Show all of them</button>
          </Empty>
        ) : (
          <>
            <label className="ap-tick ap-small ap-soft" style={{ marginTop: '1.75rem' }}>
              <input type="checkbox" checked={allShownSelected} onChange={toggleShown} />
              Select {filtered ? 'these' : 'all'}
            </label>
            <ul className={`ap-list is-${view}`}>
              {shown.map((m) => (
                <li key={m.id} className="ap-row">
                  <input type="checkbox" checked={selectedIds.includes(m.id)} onChange={() => toggle(m.id)} aria-label={`Select ${m.name}`} />
                  <div className="ap-row-name">
                    <Link to={`/monitors/${m.id}`}>{m.name}</Link>
                    <span title={m.url}>{m.url.replace(/^https?:\/\//, '')}{tagsOf(m).length > 0 && `, tagged ${tagsOf(m).join(', ')}`}</span>
                  </div>
                  <div className="ap-row-state">
                    <State state={m.state}>{STATE_WORDS[m.state]}</State>
                    {hasSpan(m) && <small>for <Since start={m.status_changed_at} /></small>}
                  </div>
                  <Beats logs={checks[m.id]} slots={40} />
                  <div className="ap-row-took">
                    <b>{m.state !== 'down' && m.last_response_time != null ? `${Math.round(m.last_response_time)} ms` : '–'}</b>
                    <small>{formatWhen(m.last_checked).replace('today ', '')}</small>
                  </div>
                </li>
              ))}
            </ul>
            <p className="ap-small ap-soft" style={{ marginTop: '0.9rem' }}>
              Each bar is one check, newest on the right. Taller took longer. Hollow means it was missed.
            </p>
            {matching.length > shown.length && (
              <button type="button" className="ap-link" style={{ marginTop: '1rem' }} onClick={() => setLimit(limit + ROWS_AT_ONCE)}>
                Show more ({matching.length - shown.length} left)
              </button>
            )}
          </>
        )}

        {permission === 'default' && (
          <p style={{ marginTop: '2rem' }}>
            Want a pop-up when something changes while this page is open?{' '}
            <button type="button" className="ap-link" onClick={() => Notification.requestPermission().then(setPermission)}>Turn it on</button>
          </p>
        )}
      </section>

      {selectedIds.length > 0 && (
        <div className="ap-picked" role="region" aria-label="Selected monitors">
          <span>{selectedIds.length} selected</span>
          <div className="ap-actions">
            <button type="button" disabled={busy} onClick={() => runBulk('pause')}>Pause</button>
            <button type="button" disabled={busy} onClick={() => runBulk('resume')}>Resume</button>
            <button type="button" disabled={busy} onClick={() => setConfirming(true)}>Delete</button>
            <button type="button" onClick={() => setSelectedIds([])}>Clear</button>
          </div>
        </div>
      )}
      {confirming && (
        <Confirm
          title={selectedIds.length === 1 ? 'Delete this monitor?' : `Delete these ${selectedIds.length} monitors?`}
          action="Delete"
          busy={busy}
          onConfirm={() => runBulk('delete')}
          onClose={() => setConfirming(false)}
        >
          Their checks and past incidents go too, and none of it can be brought back.
        </Confirm>
      )}
    </>
  )
}

export default Dashboard
