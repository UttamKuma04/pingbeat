import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getApmApplications, getMe, saveFirstName } from '../services/api'
import Select from '../components/app/Select'
import { Facts, Note } from '../components/app/ui'
import { formatSpan } from '../utils/duration'
import { notificationPermission, readPreferences, REFRESH_CHOICES, savePreference, VIEWS } from '../utils/preferences'
import { errorText, rowsOf } from '../utils/response'

function Notifications({ wanted, onChange }) {
  const [permission, setPermission] = useState(notificationPermission)

  if (permission === 'unsupported') return <p className="ap-soft">This browser can’t show pop-ups.</p>
  if (permission === 'denied') return <p className="ap-soft">Pop-ups are blocked for this site. You can allow them in your browser’s settings.</p>

  async function handleChange(event) {
    const on = event.target.checked
    if (on && permission === 'default') {
      const answer = await Notification.requestPermission()
      setPermission(answer)
      if (answer !== 'granted') return
    }
    onChange(on)
  }

  return (
    <label className="ap-tick">
      <input type="checkbox" checked={wanted && permission === 'granted'} onChange={handleChange} />
      <span>Pop up when something goes down or comes back <span className="ap-soft">while the monitors page is open</span></span>
    </label>
  )
}

function FirstName({ saved }) {
  const [name, setName] = useState(saved)
  const [message, setMessage] = useState(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      const res = await saveFirstName(name.trim())
      setName(res.data.first_name)
      setMessage({ text: 'Saved.' })
    } catch (err) {
      setMessage({ bad: true, text: [err.response?.data?.first_name].flat()[0] || errorText(err, 'That didn’t save. Try again.') })
    }
    setBusy(false)
  }

  return (
    <form className="ap-stack" style={{ maxWidth: '26rem' }} onSubmit={handleSubmit}>
      <label className="ap-field">
        <span>First name</span>
        <input className="ap-input" autoComplete="given-name" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} />
        <small>How our emails greet you. You can leave it empty.</small>
      </label>
      <div><button type="submit" className="ap-btn is-plain" disabled={busy}>Save</button></div>
      {message && <Note bad={message.bad}>{message.text}</Note>}
    </form>
  )
}

function SettingsPage() {
  const [me, setMe] = useState(null)
  const [apps, setApps] = useState([])
  const [preferences, setPreferences] = useState(readPreferences)

  useEffect(() => {
    getMe().then((res) => setMe(res.data)).catch(() => {})
    getApmApplications().then((res) => setApps(rowsOf(res))).catch(() => {})
  }, [])

  function change(name, value) {
    savePreference(name, value)
    setPreferences(readPreferences())
  }

  return (
    <>
      <h1>Settings</h1>

      <section className="ap-section">
        <h2>Your account</h2>
        <Facts rows={[['Email', me?.email || '–']]} />
        <p className="ap-soft" style={{ marginTop: '0.9rem' }}>Alerts go to this address, for each monitor where you’ve asked for email.</p>
        {me && <FirstName saved={me.first_name || ''} />}
        <p style={{ marginTop: '1.5rem' }}><Link to="/forgot-password" state={{ email: me?.email }} className="ap-link">Set a new password</Link> <span className="ap-soft">We’ll email you a code first.</span></p>
      </section>

      <section className="ap-section">
        <h2>This browser</h2>
        <p>These are kept here, not on your account. Another device keeps its own.</p>
        <div className="ap-stack" style={{ maxWidth: '26rem' }}>
          <label className="ap-field">
            <span>Show monitors as</span>
            <Select className="ap-input" value={preferences.view} onChange={(e) => change('view', e.target.value)}>
              {VIEWS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </Select>
          </label>
          <label className="ap-field">
            <span>Update the monitors page every</span>
            <Select className="ap-input" value={preferences.refresh} onChange={(e) => change('refresh', e.target.value)}>
              {REFRESH_CHOICES.map((seconds) => <option key={seconds} value={seconds}>{formatSpan(seconds)}</option>)}
            </Select>
            <small>This only refreshes the page. How often a site is checked is set on each monitor.</small>
          </label>
          <Notifications wanted={preferences.notify} onChange={(on) => change('notify', on)} />
        </div>
        <p style={{ marginTop: '1.25rem' }}><Link to="/cookies" className="ap-link">Cookies and what else we keep here</Link></p>
      </section>

      <section className="ap-section">
        <h2>Apps reporting in</h2>
        <p>
          {apps.length === 0 ? 'None yet.' : `${apps.map((app) => app.name).join(', ')}.`}{' '}
          <Link to="/apm" className="ap-link">{apps.length === 0 ? 'Add one' : 'Manage them and their keys'}</Link>
        </p>
      </section>
    </>
  )
}

export default SettingsPage
