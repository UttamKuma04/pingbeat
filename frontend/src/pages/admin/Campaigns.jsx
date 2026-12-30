import React, { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import Select from '../../components/app/Select'
import { Facts, Figures, Loading, Note, Panel } from '../../components/app/ui'
import panel from '../../services/panelApi'
import { errorText } from '../../utils/response'
import { formatWhen } from '../../utils/when'
import { Rows, usePanel } from './shared'

const STATUS = { draft: 'Draft', sending: 'Going out', stopped: 'Stopped', sent: 'Sent' }
const people = (n) => `${n} ${n === 1 ? 'person' : 'people'}`

export function Campaigns() {
  const { data, error } = usePanel('/campaigns/')
  if (!data) return error ? <Note bad>{error}</Note> : <Loading />
  return (
    <>
      <div className="ap-head">
        <div>
          <h1>Campaigns</h1>
          <p>One email to many people. Up to {data.daily_limit} go out in 24 hours, so there’s room left for alerts. {data.left_today} left for now.</p>
        </div>
        <Link to="/admin/campaigns/new" className="ap-btn">Write one</Link>
      </div>
      <Note bad>{error}</Note>
      <Rows
        empty="No campaigns yet" rows={data.rows}
        columns={[
          ['Subject', (row) => <Link to={`/admin/campaigns/${row.id}`} className="ap-link">{row.subject}</Link>, 'long'],
          ['To', (row) => data.audiences.find((item) => item.key === row.audience)?.label],
          ['Now', (row) => STATUS[row.status]],
          ['Sent', (row) => row.counts.sent, 'num'],
          ['Written', (row) => formatWhen(row.created_at)],
        ]}
      />
    </>
  )
}

// Asks for a new code before anything goes out.
function SendPanel({ title, children, action, onSend, onClose }) {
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

function Draft({ id, saved, audiences, limit, onSent }) {
  const [form, setForm] = useState({ subject: saved?.subject || '', body: saved?.body || '', audience: saved?.audience || 'everyone' })
  const { state } = useLocation()
  const [message, setMessage] = useState(state?.said ? { text: state.said } : null)
  const [busy, setBusy] = useState(false)
  const [sending, setSending] = useState(false)
  const navigate = useNavigate()
  const change = (event) => setForm({ ...form, [event.target.name]: event.target.value })
  const to = audiences.find((item) => item.key === form.audience).people
  const days = Math.ceil(to / limit)

  async function save() {
    if (!id) return (await panel.post('/campaigns/', form)).data.id
    await panel.put(`/campaigns/${id}/`, form)
    return id
  }

  // A new draft gets its own address once it's saved, and that starts this page afresh.
  function run(work) {
    return async (event) => {
      event.preventDefault()
      if (!event.currentTarget.closest('form').reportValidity()) return
      setBusy(true)
      setMessage(null)
      try {
        const at = await save()
        const said = await work(at)
        if (!id) navigate(`/admin/campaigns/${at}`, { replace: true, state: { said } })
        else setMessage({ text: said })
      } catch (err) {
        setMessage({ bad: true, text: errorText(err, 'That didn’t work. Try again.') })
      }
      setBusy(false)
    }
  }

  async function remove() {
    try {
      await panel.delete(`/campaigns/${id}/`)
      navigate('/admin/campaigns')
    } catch (err) {
      setMessage({ bad: true, text: errorText(err, 'That didn’t work. Try again.') })
    }
  }

  return (
    <>
      {message && <Note bad={message.bad}>{message.text}</Note>}
      <form className="ap-stack" style={{ maxWidth: '44rem' }} onSubmit={run(async () => 'Saved.')}>
        <label className="ap-field">
          <span>To</span>
          <Select name="audience" className="ap-input" value={form.audience} onChange={change}>
            {audiences.map((item) => <option key={item.key} value={item.key}>{`${item.label} (${item.people})`}</option>)}
          </Select>
          <small>Anyone who has asked us to stop is already left out.</small>
        </label>
        <label className="ap-field">
          <span>Subject</span>
          <input name="subject" className="ap-input" required maxLength={150} value={form.subject} onChange={change} />
        </label>
        <label className="ap-field">
          <span>Message</span>
          <textarea name="body" className="ap-input" style={{ font: 'inherit' }} rows={12} required maxLength={20000} value={form.body} onChange={change} />
          <small>{'{name}'} turns into each person’s first name, or “there” if we don’t know it. Leave an empty line between paragraphs. Web addresses turn into links. The logo and a link to stop these emails are added for you.</small>
        </label>
        <div className="ap-actions">
          <button type="button" className="ap-btn" disabled={busy || to === 0 || !id} onClick={run(async () => { setSending(true) })}>Send to {people(to)}</button>
          <button type="button" className="ap-btn is-plain" disabled={busy} onClick={run(async (at) => `A test is on its way to ${(await panel.post(`/campaigns/${at}/test/`)).data.to}.`)}>Send me a test</button>
          <button type="submit" className="ap-btn is-plain" disabled={busy}>Save</button>
          {id && <button type="button" className="ap-link" disabled={busy} onClick={remove}>Delete this draft</button>}
        </div>
        {!id && <p className="ap-soft ap-small">Save it or send yourself a test first.</p>}
      </form>
      {sending && (
        <SendPanel
          title={`Send this to ${people(to)}?`} action="Send it" onClose={() => setSending(false)}
          onSend={async (code) => { await panel.post(`/campaigns/${id}/send/`, { code }); onSent() }}
        >
          “{form.subject}” starts going out within a minute{days > 1 && ` and takes about ${days} days, at ${limit} a day`}. You can stop it partway, but not take back what has gone.
        </SendPanel>
      )}
    </>
  )
}

function Sent({ campaign, audience, reload }) {
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState('')
  const { counts, status } = campaign

  useEffect(() => {
    if (status !== 'sending') return undefined
    const timer = setInterval(reload, 10000)
    return () => clearInterval(timer)
  }, [status, reload])

  async function stop() {
    setError('')
    try {
      await panel.post(`/campaigns/${campaign.id}/stop/`)
    } catch (err) {
      setError(errorText(err, 'That didn’t work. Try again.'))
    }
    reload()
  }

  const left = counts.waiting + counts.failed
  return (
    <>
      <Note bad>{error || campaign.note}</Note>
      <Figures
        items={[
          ['Sent', counts.sent],
          ['Still to go', counts.waiting],
          ['Failed', counts.failed],
          ['Left out, as they’d said no', counts.skipped],
          // Only after a crash partway through one email.
          ...(counts.trying > 0 && status !== 'sending' ? [['Not sure, so not sent again', counts.trying]] : []),
        ]}
      />
      <div className="ap-actions" style={{ marginTop: '1.5rem' }}>
        {status === 'sending' && <button type="button" className="ap-btn" onClick={stop}>Stop it</button>}
        {status !== 'sending' && left > 0 && <button type="button" className="ap-btn" onClick={() => setAsking(true)}>{status === 'stopped' ? 'Carry on' : 'Try the failed ones again'}</button>}
      </div>
      {campaign.failed.length > 0 && (
        <section className="ap-section">
          <h2>Didn’t go</h2>
          <Rows rows={campaign.failed} columns={[['Email', (row) => row.email], ['Why', (row) => row.error, 'long']]} />
        </section>
      )}
      <section className="ap-section">
        <h2>The email</h2>
        <Facts rows={[['To', audience], ['Started', formatWhen(campaign.started_at)], ['Finished', campaign.finished_at ? formatWhen(campaign.finished_at) : 'Not yet'], ['Message', <span style={{ whiteSpace: 'pre-wrap' }}>{campaign.body}</span>]]} />
      </section>
      {asking && (
        <SendPanel
          title={`Send to the other ${people(left)}?`} action="Send" onClose={() => setAsking(false)}
          onSend={async (code) => { await panel.post(`/campaigns/${campaign.id}/resume/`, { code }); setAsking(false); reload() }}
        >
          Nobody who has already had it gets it twice.
        </SendPanel>
      )}
    </>
  )
}

export function CampaignPage() {
  const { id } = useParams()
  const isNew = id === 'new'
  const list = usePanel('/campaigns/')
  return (
    <>
      <p style={{ marginBottom: '1rem' }}><Link to="/admin/campaigns" className="ap-link">All campaigns</Link></p>
      <Note bad>{list.error}</Note>
      {!list.data ? !list.error && <Loading /> : isNew
        ? <><h1>New campaign</h1><Draft audiences={list.data.audiences} limit={list.data.daily_limit} /></>
        : <Existing id={id} list={list.data} />}
    </>
  )
}

function Existing({ id, list }) {
  const { data, error, reload } = usePanel(`/campaigns/${id}/`)
  if (!data) return error ? <Note bad>{error}</Note> : <Loading />
  return (
    <>
      <h1 style={{ overflowWrap: 'anywhere' }}>{data.subject}</h1>
      <p className="ap-soft" style={{ marginTop: '0.6rem' }}>{STATUS[data.status]}</p>
      <Note bad>{error}</Note>
      {data.status === 'draft'
        ? <Draft id={id} saved={data} audiences={list.audiences} limit={list.daily_limit} onSent={reload} />
        : <Sent campaign={data} audience={list.audiences.find((item) => item.key === data.audience)?.label} reload={reload} />}
    </>
  )
}
