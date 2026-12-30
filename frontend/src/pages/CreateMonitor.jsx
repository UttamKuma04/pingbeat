import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { createMonitor, getMonitor, getMonitors, updateMonitor } from '../services/api'
import Select from '../components/app/Select'
import { Loading, Note } from '../components/app/ui'
import { formatSpan } from '../utils/duration'
import { countOf, errorText } from '../utils/response'

const MAX_MONITORS = 10
const LIMIT_MESSAGE = `You’re watching ${MAX_MONITORS} addresses, which is the most one account can have. Delete one to make room.`

const INTERVALS = [[300, '5 minutes'], [600, '10 minutes'], [1800, '30 minutes'], [3600, 'hour']]

const CHANNELS = {
  email: 'Nowhere else',
  slack: 'Slack',
  discord: 'Discord',
  webhook: 'Another address',
}

const BLANK = {
  name: '',
  url: '',
  expected_status: 200,
  interval_seconds: 300,
  timeout_seconds: 30,
  is_active: true,
  email_alerts: false,
  http_method: 'GET',
  headers: '{}',
  body: '',
  keyword: '',
  assert_keyword: '',
  assert_max_response_time_ms: '',
  webhook_url: '',
  notification_channel: 'email',
  tags: '',
}

function fromMonitor(monitor) {
  const form = Object.fromEntries(Object.keys(BLANK).map((key) => [key, monitor[key] ?? BLANK[key]]))
  return { ...form, headers: JSON.stringify(monitor.headers || {}, null, 2) }
}

function wholeNumber(value, min, max = Infinity) {
  const number = parseInt(value, 10)
  return Number.isInteger(number) && number >= min && number <= max ? number : null
}

// Returns { payload } or { problem }.
function toPayload(form) {
  const expected = wholeNumber(form.expected_status, 100, 599)
  if (expected === null) return { problem: 'The expected answer has to be a code between 100 and 599.' }
  const timeout = wholeNumber(form.timeout_seconds, 1)
  if (timeout === null) return { problem: 'Say how many seconds to wait, 1 or more.' }

  let slowest = null
  if (form.assert_max_response_time_ms !== '') {
    slowest = wholeNumber(form.assert_max_response_time_ms, 0)
    if (slowest === null) return { problem: 'The slowest answer you’ll accept has to be a number of milliseconds.' }
  }

  let headers = {}
  if (form.headers.trim()) {
    try {
      headers = JSON.parse(form.headers)
    } catch {
      headers = null
    }
    if (typeof headers !== 'object' || headers === null || Array.isArray(headers)) {
      return { problem: 'The headers need to be a JSON object, like {"Authorization": "Bearer abc"}.' }
    }
  }

  return {
    payload: {
      ...form,
      expected_status: expected,
      interval_seconds: Number(form.interval_seconds),
      timeout_seconds: timeout,
      headers,
      keyword: form.keyword.trim() || null,
      assert_keyword: form.assert_keyword.trim() || null,
      assert_max_response_time_ms: slowest,
      webhook_url: form.webhook_url.trim() || null,
      tags: form.tags.trim(),
    },
  }
}

// The form read back as a sentence, so a mistake is easy to spot.
function InWords({ form, intervals }) {
  const every = intervals.find(([seconds]) => seconds === Number(form.interval_seconds))[1]
  const phrase = form.assert_keyword.trim() || form.keyword.trim()
  const conditions = [
    <>the answer isn’t <b>{form.expected_status || '…'}</b></>,
    phrase && <>it doesn’t say <b>“{phrase}”</b></>,
    form.assert_max_response_time_ms !== '' && <>it takes longer than <b>{form.assert_max_response_time_ms} ms</b></>,
    <>nothing comes back in <b>{form.timeout_seconds || '…'} seconds</b></>,
  ].filter(Boolean)
  const told = [form.email_alerts && 'by email', form.notification_channel !== 'email' && `through ${form.notification_channel === 'webhook' ? 'your webhook' : CHANNELS[form.notification_channel]}`].filter(Boolean)

  return (
    <p className="ap-said">
      Every <b>{every}</b>, open <b>{form.url || 'an address'}</b>. Call it down if{' '}
      {conditions.map((condition, i) => (
        <React.Fragment key={i}>
          {i > 0 && (i === conditions.length - 1 ? ' or ' : ', ')}
          {condition}
        </React.Fragment>
      ))}
      . {told.length ? <>Tell me <b>{told.join(' and ')}</b> when that changes.</> : <b>Don’t send me anything.</b>}
    </p>
  )
}

function Field({ label, hint, className, children }) {
  return (
    <label className={`ap-field ${className || ''}`}>
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  )
}

function CreateMonitor() {
  const { id } = useParams()
  const navigate = useNavigate()
  const editing = Boolean(id)

  const [form, setForm] = useState(BLANK)
  const [fetching, setFetching] = useState(editing)
  const [missing, setMissing] = useState(false)
  const [full, setFull] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!editing) {
      getMonitors().then((res) => setFull(countOf(res) >= MAX_MONITORS)).catch(() => {})
      return
    }
    setFetching(true)
    getMonitor(id)
      .then((res) => setForm(fromMonitor(res.data)))
      .catch(() => setMissing(true))
      .finally(() => setFetching(false))
  }, [editing, id])

  const input = (name) => ({
    className: 'ap-input',
    value: form[name],
    onChange: (event) => setForm({ ...form, [name]: event.target.value }),
  })
  const tick = (name) => ({
    type: 'checkbox',
    checked: form[name],
    onChange: (event) => setForm({ ...form, [name]: event.target.checked }),
  })

  async function handleSubmit(event) {
    event.preventDefault()
    const { payload, problem } = toPayload(form)
    setError(problem || '')
    if (problem || full) return

    setSaving(true)
    try {
      if (editing) await updateMonitor(id, payload)
      else await createMonitor(payload)
      navigate(editing ? `/monitors/${id}` : '/dashboard')
    } catch (err) {
      setError(errorText(err, 'That didn’t save. Check the form and try again.'))
      setSaving(false)
    }
  }

  if (fetching) return <Loading>Opening the monitor</Loading>
  if (missing) {
    return (
      <>
        <h1>We couldn’t open that monitor.</h1>
        <p style={{ marginTop: '1rem' }}>It may have been deleted. <Link to="/dashboard" className="ap-link">Back to your monitors</Link></p>
      </>
    )
  }

  // A monitor made another way can have an interval that isn't offered here.
  const current = Number(form.interval_seconds)
  const intervals = INTERVALS.some(([seconds]) => seconds === current) ? INTERVALS : [[current, formatSpan(current)], ...INTERVALS]
  const sendsBody = !['GET', 'HEAD'].includes(form.http_method)

  return (
    <form className="ap-form" onSubmit={handleSubmit}>
      <h1>{editing ? `Edit ${form.name}` : 'What should we watch?'}</h1>
      <Note bad>{full ? LIMIT_MESSAGE : ''}</Note>

      <div className="ap-stack">
        <Field label="Address">
          <input {...input('url')} type="url" required autoFocus={!editing} placeholder="https://example.com/checkout" />
        </Field>
        <Field label="Name" hint="What you’d call it in a message at three in the morning.">
          <input {...input('name')} type="text" required placeholder="Checkout" />
        </Field>
        <InWords form={form} intervals={intervals} />
      </div>

      <fieldset>
        <legend>The check</legend>
        <Field label="Check every" className="is-third">
          <Select {...input('interval_seconds')}>
            {intervals.map(([seconds, label]) => <option key={seconds} value={seconds}>{label}</option>)}
          </Select>
        </Field>
        <Field label="Expect the answer" className="is-third" hint="200 means the page is fine.">
          <input {...input('expected_status')} type="number" required />
        </Field>
        <Field label="Give up after" className="is-third" hint="Seconds.">
          <input {...input('timeout_seconds')} type="number" required />
        </Field>
        <Field label="It should say" className="is-half" hint="Optional. A word or phrase that’s only there when the page works.">
          <input {...input('assert_keyword')} type="text" placeholder="Add to basket" />
        </Field>
        <Field label="It should answer within" className="is-half" hint="Optional. Milliseconds. Slower than this counts as down.">
          <input {...input('assert_max_response_time_ms')} type="number" placeholder="2000" />
        </Field>
      </fieldset>

      <fieldset>
        <legend>Who hears about it</legend>
        <label className="ap-tick">
          <input {...tick('email_alerts')} />
          <span>Email me when it goes down and when it comes back</span>
        </label>
        <Field label="Also send it to" className="is-third">
          <Select {...input('notification_channel')}>
            {Object.entries(CHANNELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </Select>
        </Field>
        {form.notification_channel !== 'email' && (
          <Field label={form.notification_channel === 'webhook' ? 'Address to call' : `${CHANNELS[form.notification_channel]} webhook address`} className="is-wide">
            <input {...input('webhook_url')} type="url" required placeholder="https://" />
          </Field>
        )}
      </fieldset>

      <fieldset>
        <legend>For APIs</legend>
        <Field label="Method" className="is-third">
          <Select {...input('http_method')}>
            {['GET', 'POST', 'PUT', 'DELETE', 'HEAD'].map((method) => <option key={method}>{method}</option>)}
          </Select>
        </Field>
        <Field label="Headers" hint="As a JSON object. Leave {} for none.">
          <textarea {...input('headers')} rows={3} spellCheck={false} />
        </Field>
        {sendsBody && (
          <Field label="Body" hint="Sent exactly as you type it.">
            <textarea {...input('body')} rows={3} spellCheck={false} />
          </Field>
        )}
      </fieldset>

      <fieldset>
        <legend>Keeping things tidy</legend>
        <Field label="Tags" hint="Separate them with commas. You can filter by them later.">
          <input {...input('tags')} type="text" placeholder="shop, production" />
        </Field>
        {editing && (
          <label className="ap-tick">
            <input {...tick('is_active')} />
            <span>Keep checking this address</span>
          </label>
        )}
      </fieldset>

      <Note bad>{error}</Note>
      <div className="ap-actions" style={{ marginTop: '2rem' }}>
        <button type="submit" className="ap-btn" disabled={saving || full}>{saving ? 'Saving' : editing ? 'Save changes' : 'Start watching'}</button>
        <Link to={editing ? `/monitors/${id}` : '/dashboard'} className="ap-link">Cancel</Link>
      </div>
    </form>
  )
}

export default CreateMonitor
