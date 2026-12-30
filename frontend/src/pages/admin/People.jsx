import React, { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Select from '../../components/app/Select'
import { Facts, Figures, Loading, Note } from '../../components/app/ui'
import { formatSpan } from '../../utils/duration'
import { formatWhen } from '../../utils/when'
import { ACTIVITY, DeletePanel, OWN_ACTIVITY, Pager, Rows, Search, usePanel, useSettled } from './shared'

const day = (value) => new Date(value).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })
const seen = (value) => (value ? formatWhen(value) : 'Not since we started noting it')

export function Overview() {
  const { data, error } = usePanel('/overview/')
  if (!data) return error ? <Note bad>{error}</Note> : <Loading />
  return (
    <>
      <h1>Overview</h1>
      <Figures
        items={[
          ['People with an account', data.users],
          ['Joined in the last 7 days', data.joined_this_week],
          ['Here in the last 7 days', data.seen_this_week],
          ['Monitors running', data.monitors],
          ['Monitors down right now', data.down_now],
          ['Apps reporting in', data.apps],
        ]}
      />
      <section className="ap-section">
        <h2>Newest people</h2>
        <Rows
          empty="Nobody has signed up yet" rows={data.newest}
          columns={[
            ['Email', (user) => <Link to={`/admin/users/${user.id}`} className="ap-link">{user.email}</Link>],
            ['Joined', (user) => formatWhen(user.joined)],
          ]}
        />
      </section>
      <section className="ap-section">
        <h2>Latest activity</h2>
        <Rows empty="Nothing noted yet" rows={data.latest} columns={ACTIVITY} />
      </section>
    </>
  )
}

export function Users() {
  const [typed, setTyped] = useState('')
  const [sort, setSort] = useState('joined')
  const [page, setPage] = useState(1)
  const q = useSettled(typed)
  const { data, error } = usePanel('/users/', { q, sort, page })

  return (
    <>
      <div className="ap-head">
        <h1>Users</h1>
        <Link to="/admin/users/unused" className="ap-btn is-plain">Unused accounts</Link>
      </div>
      <div className="ap-filters" style={{ marginTop: '1.5rem' }}>
        <Search label="Find an email address" value={typed} onChange={(value) => { setTyped(value); setPage(1) }} />
        <Select className="ap-input is-auto" aria-label="Order" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1) }}>
          <option value="joined">Newest first</option>
          <option value="seen">Last here first</option>
          <option value="monitors">Most monitors first</option>
        </Select>
      </div>
      <Note bad>{error}</Note>
      {!data ? !error && <Loading /> : (
        <>
          <Rows
            empty="Nobody matches that" rows={data.rows}
            columns={[
              ['Email', (user) => <><Link to={`/admin/users/${user.id}`} className="ap-link">{user.email}</Link>{!user.active && ' (switched off)'}</>],
              ['Joined', (user) => day(user.joined)],
              ['Last here', (user) => (user.seen ? formatWhen(user.seen) : '–')],
              ['Monitors', (user) => user.monitors, 'num'],
              ['Apps', (user) => user.apps, 'num'],
            ]}
          />
          <Pager page={data.page} more={data.page < data.pages} onPage={setPage}>{data.count} {data.count === 1 ? 'person' : 'people'}</Pager>
        </>
      )}
    </>
  )
}

export function UserPage() {
  const { id } = useParams()
  const [page, setPage] = useState(1)
  const { data, error } = usePanel(`/users/${id}/`, { page })
  const [deleting, setDeleting] = useState(false)
  const navigate = useNavigate()
  if (!data) return error ? <Note bad>{error}</Note> : <Loading />
  return (
    <>
      <p style={{ marginBottom: '1rem' }}><Link to="/admin/users" className="ap-link">All users</Link></p>
      <h1 style={{ overflowWrap: 'anywhere' }}>{data.email}</h1>
      <Note bad>{error}</Note>
      <Facts
        rows={[
          ['First name', data.first_name || 'Not known'],
          ['Joined', formatWhen(data.joined)],
          ['Last here', seen(data.seen)],
          ['Signs in with', data.password ? 'A password, or Google' : 'Google'],
          ['Emails about PingBEAT', data.unsubscribed ? `Said no, ${formatWhen(data.unsubscribed)}` : 'Yes'],
          ...(data.active ? [] : [['Account', 'Switched off']]),
          ['Status pages', data.status_pages.length === 0 ? 'None' : data.status_pages.map((item) => `${item.title}${item.public ? '' : ' (private)'}`).join(', ')],
          ['Apps', data.apps.length === 0 ? 'None' : data.apps.map((app) => app.name).join(', ')],
        ]}
      />
      <section className="ap-section">
        <h2>Monitors</h2>
        <Rows
          empty="No monitors yet" rows={data.monitors}
          columns={[
            ['Name', (row) => row.name],
            ['Address', (row) => row.url, 'long'],
            ['Now', (row) => (!row.on ? 'Paused' : row.down ? <span className="ap-bad">Down</span> : 'Running')],
            ['Checked every', (row) => formatSpan(row.every)],
            ['Added', (row) => day(row.added)],
          ]}
        />
      </section>
      <section className="ap-section">
        <h2>What they’ve done</h2>
        <Rows empty="Nothing noted yet" rows={data.activity.rows} columns={OWN_ACTIVITY} />
        <Pager page={data.activity.page} more={data.activity.page < data.activity.pages} onPage={setPage} />
      </section>
      <section className="ap-section">
        <h2>Delete this user</h2>
        <p>Their account and everything in it goes, for good. Do this when someone asks to be deleted.</p>
        <button type="button" className="ap-btn is-plain" style={{ marginTop: 16 }} onClick={() => setDeleting(true)}>Delete this user</button>
      </section>
      {deleting && (
        <DeletePanel
          table="auth_user" ids={[data.id]} what={data.email} onClose={() => setDeleting(false)}
          onDone={() => navigate('/admin/users', { replace: true })}
        />
      )}
    </>
  )
}

export function ActivityPage({ byAdmin = false }) {
  const [typed, setTyped] = useState('')
  const [page, setPage] = useState(1)
  const q = useSettled(typed)
  const { data, error } = usePanel('/activity/', { by: byAdmin ? 'admin' : 'users', q, page })
  return (
    <>
      <div className="ap-head">
        <div>
          <h1>{byAdmin ? 'Admin log' : 'Activity'}</h1>
          <p>{byAdmin ? 'Everything done in this panel, wrong codes included. It can’t be edited here.' : 'What people do in their accounts, kept for 180 days.'}</p>
        </div>
        <Search label="Find a person or an action" value={typed} onChange={(value) => { setTyped(value); setPage(1) }} />
      </div>
      <Note bad>{error}</Note>
      {!data ? !error && <Loading /> : (
        <>
          <Rows empty={q ? 'Nothing matches that' : 'Nothing noted yet'} rows={data.rows} columns={ACTIVITY} />
          <Pager page={data.page} more={data.page < data.pages} onPage={setPage} />
        </>
      )}
    </>
  )
}
