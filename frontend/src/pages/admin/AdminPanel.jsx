import React, { useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import SeoHead from '../../components/SeoHead'
import AuthLayout, { Field } from '../../components/site/AuthLayout'
import { Note } from '../../components/app/ui'
import { checkAdmin, isUnlocked, lockPanel, unlockPanel, whenLocked } from '../../services/panelApi'
import { errorText } from '../../utils/response'
import NotFoundPage from '../NotFoundPage'
import { ActivityPage, Overview, UserPage, Users } from './People'
import { CampaignPage, Campaigns } from './Campaigns'
import Database from './Database'
import Unused from './Unused'
import '../../app.css'

const LINKS = [
  ['/admin', 'Overview', 'M4 20v-7M9 20V8M14 20v-9M19 20V4'],
  ['/admin/users', 'Users', 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.5-6 8-6s8 2 8 6'],
  ['/admin/activity', 'Activity', 'M3 12h4l3-8 4 16 3-8h4'],
  ['/admin/campaigns', 'Campaigns', 'M3 5h18v14H3zM3 6l9 7 9-7'],
  ['/admin/database', 'Database', 'M4 6c0-4 16-4 16 0v12c0 4-16 4-16 0zM4 6c0 4 16 4 16 0M4 12c0 4 16 4 16 0'],
  ['/admin/log', 'Admin log', 'M5 3h14v18H5zM9 8h6M9 12h6'],
]

function Icon({ d }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
}

function Unlock({ onOpen }) {
  const [admin, setAdmin] = useState(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    checkAdmin().then(() => setAdmin(true)).catch((err) => {
      if (err.response?.status === 404) setAdmin(false)
      else setError(errorText(err, 'That didn’t work. Reload the page to try again.'))
    })
  }, [])

  async function handleSubmit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await unlockPanel(code)
      onOpen()
    } catch (err) {
      setError(errorText(err, 'That didn’t work. Try again in a moment.'))
      setCode('')
      setBusy(false)
    }
  }

  if (admin === false) return <NotFoundPage />
  if (admin === null) return error ? <div className="ap"><main className="ap-main"><Note bad>{error}</Note></main></div> : null

  return (
    <AuthLayout title="Admin panel" aside="It locks itself after 30 minutes without use.">
      <SeoHead title="Admin panel · PingBEAT" robots="noindex, nofollow" />
      <p>Enter the code from your authenticator app. <Link to="/dashboard">Back to monitors</Link></p>
      <form onSubmit={handleSubmit}>
        <Field label="Six-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} autoFocus value={code} onChange={(e) => setCode(e.target.value)} />
        {error && <p className="st-error" role="alert">{error}</p>}
        <button type="submit" className="lp-btn" disabled={busy}>{busy ? 'Checking…' : 'Unlock'}</button>
      </form>
    </AuthLayout>
  )
}

function Shell({ onLock }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    setMenuOpen(false)
    window.scrollTo(0, 0)
  }, [pathname])

  const brand = <Link to="/admin" className="ap-brand"><img src="/logo-light.svg" alt="PingBEAT admin" width="148" height="34" /></Link>

  return (
    <div className="ap">
      <SeoHead title="Admin panel · PingBEAT" robots="noindex, nofollow" />
      <div className="ap-bar">
        {brand}
        <button type="button" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>Menu</button>
      </div>
      {menuOpen && <div className="ap-shade" onClick={() => setMenuOpen(false)} />}
      <aside className={`ap-side ${menuOpen ? 'is-open' : ''}`}>
        {brand}
        <nav className="ap-nav" aria-label="Admin" style={{ marginTop: '1.4rem' }}>
          <ul>
            {LINKS.map(([to, label, icon]) => (
              <li key={to}><NavLink to={to} end={to === '/admin'}><Icon d={icon} />{label}</NavLink></li>
            ))}
          </ul>
        </nav>
        <div className="ap-side-foot">
          <Link to="/dashboard"><Icon d="M20 12H5M11 6l-6 6 6 6" />Back to monitors</Link>
          <button type="button" onClick={() => { lockPanel(); onLock(); navigate('/admin') }}><Icon d="M6 11h12v9H6zM8 11V8a4 4 0 018 0v3" />Lock the panel</button>
        </div>
      </aside>
      <main className="ap-main">
        <Routes>
          <Route index element={<Overview />} />
          <Route path="users" element={<Users />} />
          <Route path="users/unused" element={<Unused />} />
          <Route path="users/:id" element={<UserPage key={pathname} />} />
          <Route path="activity" element={<ActivityPage key="users" />} />
          <Route path="log" element={<ActivityPage key="admin" byAdmin />} />
          <Route path="campaigns" element={<Campaigns />} />
          <Route path="campaigns/:id" element={<CampaignPage key={pathname} />} />
          <Route path="database" element={<Database />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </main>
    </div>
  )
}

function AdminPanel() {
  const [open, setOpen] = useState(isUnlocked)
  const { pathname } = useLocation()

  useEffect(() => {
    whenLocked(() => setOpen(false))
    return () => whenLocked(() => {})
  }, [])

  if (!localStorage.getItem('access_token')) return <Navigate to="/login" replace state={{ from: pathname }} />
  return open ? <Shell onLock={() => setOpen(false)} /> : <Unlock onOpen={() => setOpen(true)} />
}

export default AdminPanel
