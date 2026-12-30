import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getApmApplications, getMe } from '../services/api'
import Select from '../components/app/Select'
import { Facts } from '../components/app/ui'
import { formatSpan } from '../utils/duration'
import { notificationPermission, readPreferences, REFRESH_CHOICES, savePreference, VIEWS } from '../utils/preferences'
import { rowsOf } from '../utils/response'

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
        <Facts rows={[['Name', me?.username || '–'], ['Email', me?.email || '–']]} />
        <p className="ap-soft" style={{ marginTop: '0.9rem' }}>Alerts go to this address, for each monitor where you’ve asked for email.</p>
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
