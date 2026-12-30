import React, { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Empty, Panel } from '../../components/app/ui'
import panel from '../../services/panelApi'
import { errorText } from '../../utils/response'
import { formatWhen } from '../../utils/when'

// Keeps showing the last answer while the next one is on its way.
export function usePanel(address, params) {
  const [state, setState] = useState({ data: null, error: '' })
  const asked = JSON.stringify(params || {})
  const [round, setRound] = useState(0)

  useEffect(() => {
    const stop = new AbortController()
    panel.get(address, { params: JSON.parse(asked), signal: stop.signal })
      .then((res) => setState({ data: res.data, error: '' }))
      .catch((err) => {
        if (!stop.signal.aborted) setState((last) => ({ ...last, error: errorText(err, 'That didn’t load. Try again.') }))
      })
    return () => stop.abort()
  }, [address, asked, round])

  const reload = useCallback(() => setRound((n) => n + 1), [])
  return { ...state, reload }
}

// What's typed, once the typing has paused.
export function useSettled(value, wait = 350) {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), wait)
    return () => clearTimeout(timer)
  }, [value, wait])
  return settled
}

export function Search({ label, value, onChange }) {
  return (
    <input
      type="search" className="ap-input is-auto" style={{ width: '20rem' }} aria-label={label} placeholder={label}
      value={value} onChange={(event) => onChange(event.target.value)}
    />
  )
}

// columns: [heading, (row) => cell, 'num' | 'long']
export function Rows({ columns, rows, empty }) {
  if (rows.length === 0) return <Empty title={empty} />
  const look = { num: 'is-num', long: 'ap-cell-long' }
  return (
    <div className="ap-table-wrap" tabIndex={0} role="group" aria-label="Table">
      <table className="ap-table">
        <thead><tr>{columns.map(([heading, , kind], i) => <th key={i} scope="col" className={look[kind]}>{heading}</th>)}</tr></thead>
        <tbody>
          {rows.map((row, n) => (
            <tr key={row.id ?? n}>{columns.map(([, cell, kind], i) => <td key={i} className={look[kind]}>{cell(row)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Pager({ page, more, onPage, children }) {
  if (page === 1 && !more) return children ? <div className="ap-pager"><span>{children}</span></div> : null
  return (
    <div className="ap-pager">
      <span>{children || `Page ${page}`}</span>
      <div>
        <button type="button" disabled={page === 1} onClick={() => onPage(page - 1)}>Back</button>
        <button type="button" disabled={!more} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </div>
  )
}

// Asks for a new code before something that can’t be taken back.
export function CodePanel({ title, children, action, onSend, onClose }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onSend(code)
    } catch (err) {
      setError(errorText(err, 'That didn’t work. Try again.'))
      setCode('')
      setBusy(false)
    }
  }

  return (
    <Panel title={title} onClose={onClose}>
      <h2>{title}</h2>
      <p className="ap-soft" style={{ marginTop: '0.75rem' }}>{children}</p>
      <form onSubmit={handleSubmit}>
        <label className="ap-field">
          <span>A new code from your authenticator app</span>
          <input className="ap-input" required autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} />
        </label>
        {error && <p className="ap-bad" role="alert">{error}</p>}
        <div className="ap-actions">
          <button type="submit" className="ap-btn" disabled={busy}>{busy ? 'One moment' : action}</button>
          <button type="button" className="ap-link" onClick={onClose}>Not yet</button>
        </div>
      </form>
    </Panel>
  )
}

const when = ['When', (row) => <span style={{ whiteSpace: 'nowrap' }}>{formatWhen(row.at)}</span>]
const what = ['What', (row) => row.what]
const detail = ['Details', (row) => row.detail, 'long']
const ip = ['IP address', (row) => row.ip || '–']
const who = ['Who', (row) => <Link to={`/admin/users/${row.user}`} className="ap-link">{row.email}</Link>]

export const ACTIVITY = [when, who, what, detail, ip]
export const OWN_ACTIVITY = [when, what, detail, ip]
