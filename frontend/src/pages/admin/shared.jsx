import React, { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Empty } from '../../components/app/ui'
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

const when = ['When', (row) => <span style={{ whiteSpace: 'nowrap' }}>{formatWhen(row.at)}</span>]
const what = ['What', (row) => row.what]
const detail = ['Details', (row) => row.detail, 'long']
const ip = ['IP address', (row) => row.ip || '–']
const who = ['Who', (row) => <Link to={`/admin/users/${row.user}`} className="ap-link">{row.email}</Link>]

export const ACTIVITY = [when, who, what, detail, ip]
export const OWN_ACTIVITY = [when, what, detail, ip]
