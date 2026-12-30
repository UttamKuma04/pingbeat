import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getIncidents, getMonitorsCached, getStatusPagesCached } from '../services/api'
import { rowsOf } from '../utils/response'
import { formatWhen } from '../utils/when'
import { Panel } from './app/ui'
import { plainReason } from '../utils/reason'

const PLACES = [
  ['Add a monitor', 'Watch another address', '/monitors/new'],
  ['Trends', 'Uptime and speed across everything', '/analytics'],
  ['Check log', 'Every recent check', '/logs'],
  ['Requests', 'How fast your own app answers', '/apm'],
  ['Settings', 'Your account and this browser', '/settings'],
].map(([title, detail, path]) => ({ type: 'Go to', title, detail, path }))

function GlobalSearch({ onClose }) {
  const [query, setQuery] = useState('')
  const [found, setFound] = useState([])
  const [at, setAt] = useState(0)
  const navigate = useNavigate()

  useEffect(() => {
    Promise.allSettled([getMonitorsCached(), getIncidents(), getStatusPagesCached()]).then((results) => {
      const [monitors, incidents, pages] = results.map((r) => (r.status === 'fulfilled' ? rowsOf(r.value) : []))
      setFound([
        ...monitors.map((m) => ({ type: 'Monitor', title: m.name, detail: m.url, path: `/monitors/${m.id}` })),
        ...incidents.map((i) => ({
          type: i.resolved_at ? 'Past incident' : 'Open incident',
          title: i.monitor_name || `Monitor ${i.monitor}`,
          detail: plainReason(i.error_message) || `Started ${formatWhen(i.started_at)}`,
          path: `/monitors/${i.monitor}`,
        })),
        ...pages.map((p) => ({ type: 'Status page', title: p.title, detail: `/status/${p.slug}`, path: '/status-pages' })),
      ])
    })
  }, [])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return [...found.filter((item) => item.type === 'Monitor').slice(0, 5), ...PLACES]
    return [...found, ...PLACES]
      .filter((item) => `${item.type} ${item.title} ${item.detail}`.toLowerCase().includes(q))
      .slice(0, 10)
  }, [found, query])

  function go(item) {
    onClose()
    navigate(item.path)
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setAt((i) => (i + step + results.length) % Math.max(results.length, 1))
    }
    if (event.key === 'Enter' && results[at]) go(results[at])
  }

  return (
    <Panel title="Search" className="ap-find" onClose={onClose}>
      <input
        autoFocus
        type="search"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setAt(0)
        }}
        onKeyDown={handleKeyDown}
        placeholder="Find a monitor, incident or page"
        aria-label="Find a monitor, incident or page"
      />
      {results.length === 0 ? (
        <p style={{ padding: '1.25rem' }}>Nothing matches “{query}”.</p>
      ) : (
        <ul role="listbox" aria-label="Results">
          {results.map((item, i) => (
            <li key={`${item.type}-${item.title}-${i}`} role="presentation">
              <button type="button" role="option" aria-selected={i === at} onMouseMove={() => setAt(i)} onClick={() => go(item)}>
                <span><b>{item.title}</b><small>{item.detail}</small></span>
                <span>{item.type}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

export default GlobalSearch
