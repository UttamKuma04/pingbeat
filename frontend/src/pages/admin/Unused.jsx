import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { Loading, Note } from '../../components/app/ui'
import panel from '../../services/panelApi'
import { formatWhen } from '../../utils/when'
import { CodePanel, Rows, usePanel } from './shared'

const accounts = (n) => `${n} ${n === 1 ? 'account' : 'accounts'}`

// The server decides what counts as unused, and checks again before deleting. See backend/panel/unused.py.
function Unused() {
  const { data, error, reload } = usePanel('/users/unused/')
  const [picked, setPicked] = useState([])
  const [asking, setAsking] = useState(false)
  const [done, setDone] = useState('')

  if (!data) return error ? <Note bad>{error}</Note> : <Loading />

  const { rows, count } = data
  const all = rows.length > 0 && picked.length === rows.length
  const toggle = (id) => setPicked((now) => (now.includes(id) ? now.filter((item) => item !== id) : [...now, id]))

  async function remove(code) {
    const res = await panel.post('/users/unused/', { code, ids: picked })
    const { deleted, kept } = res.data
    setDone(`Deleted ${accounts(deleted)}.${kept ? ` Kept ${kept}, which ${kept === 1 ? 'is' : 'are'} in use now or already gone.` : ''}`)
    setPicked([])
    setAsking(false)
    reload()
  }

  return (
    <>
      <p style={{ marginBottom: '1rem' }}><Link to="/admin/users" className="ap-link">All users</Link></p>
      <h1>Unused accounts</h1>
      <p className="ap-soft" style={{ marginTop: '0.75rem', maxWidth: '44rem' }}>
        Made with a password more than 7 days ago, never opened again after the first day, and with no monitors, apps or status pages. Most are bots, but some may be people who never got started. Campaigns already leave them out.
      </p>
      <Note bad>{error}</Note>
      {done && <Note>{done}</Note>}
      {rows.length > 0 && (
        <div className="ap-filters" style={{ marginTop: '1.5rem' }}>
          <label className="ap-tick">
            <input type="checkbox" checked={all} onChange={() => setPicked(all ? [] : rows.map((row) => row.id))} />
            {count > rows.length ? `Select these ${rows.length} of ${count}` : `Select all ${count}`}
          </label>
          <button type="button" className="ap-btn" disabled={picked.length === 0} onClick={() => { setDone(''); setAsking(true) }}>
            {picked.length ? `Delete ${accounts(picked.length)}` : 'Delete'}
          </button>
        </div>
      )}
      <Rows
        empty="No unused accounts" rows={rows}
        columns={[
          ['', (row) => <input type="checkbox" checked={picked.includes(row.id)} onChange={() => toggle(row.id)} aria-label={`Select ${row.email}`} />],
          ['Email', (row) => <Link to={`/admin/users/${row.id}`} className="ap-link">{row.email}</Link>],
          ['First name', (row) => row.first_name || '–'],
          ['Joined', (row) => formatWhen(row.joined)],
          ['Last here', (row) => (row.seen ? formatWhen(row.seen) : '–')],
          ['Signed up from', (row) => row.ip || '–'],
        ]}
      />
      {asking && (
        <CodePanel title={`Delete ${accounts(picked.length)}?`} action="Delete for good" onClose={() => setAsking(false)} onSend={remove}>
          This can’t be undone. Anyone real could sign up again with the same address. An account that has been used in the meantime is kept.
        </CodePanel>
      )}
    </>
  )
}

export default Unused
