import React, { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { clearApiCache, getIncidents, getMe } from '../../services/api'
import { lockPanel } from '../../services/panelApi'
import { rowsOf } from '../../utils/response'
import GlobalSearch from '../GlobalSearch'
import '../../app.css'

const COLLAPSED_KEY = 'pinbeat_sidebar_collapsed'

const GROUPS = [
  [
    { to: '/dashboard', label: 'Monitors', also: '/monitors/', icon: 'M4 20v-7M9 20V8M14 20v-9M19 20V4' },
    { to: '/incidents', label: 'Incidents', icon: 'M12 3l9.5 17h-19zM12 10v4M12 16.5v1.5' },
    { to: '/logs', label: 'Check log', icon: 'M4 6h16M4 12h16M4 18h10' },
  ],
  [
    { to: '/analytics', label: 'Trends', icon: 'M3 17l6-6 4 3 8-9' },
    { to: '/apm', label: 'Requests', end: true, icon: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3.5 2' },
  ],
  [
    { to: '/status-pages', label: 'Status pages', icon: 'M3 4h18v16H3zM3 9h18' },
    { to: '/settings', label: 'Settings', icon: 'M4 8h9M17 8h3M4 16h3M11 16h9M15 5v6M9 13v6' },
    { to: '/apm/doc', label: 'Setup guide', icon: 'M5 3h14v18H5zM9 8h6M9 12h6' },
  ],
]

function Icon({ d }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
}

function Brand() {
  return (
    <Link to="/dashboard" className="ap-brand">
      <img src="/logo-light.svg" alt="PingBEAT" width="148" height="34" />
    </Link>
  )
}

function AppShell({ children }) {
  const [email, setEmail] = useState('')
  const [isAdmin, setIsAdmin] = useState(false)
  const [openIncidents, setOpenIncidents] = useState(0)
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSED_KEY) === 'true')
  const [menuOpen, setMenuOpen] = useState(false)
  const [searching, setSearching] = useState(false)
  const { pathname } = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    getMe().then((res) => {
      setEmail(res.data.email || res.data.username || '')
      setIsAdmin(Boolean(res.data.is_admin))
    }).catch(() => {})
  }, [])

  // The shell outlives the page inside it, so moving between pages has to
  // close the menu, go back to the top and look for new incidents.
  useEffect(() => {
    setMenuOpen(false)
    window.scrollTo(0, 0)
    getIncidents()
      .then((res) => setOpenIncidents(rowsOf(res).filter((incident) => !incident.resolved_at).length))
      .catch(() => {})
  }, [pathname])

  useEffect(() => {
    function onKeyDown(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearching(true)
      }
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  function toggleCollapsed() {
    localStorage.setItem(COLLAPSED_KEY, String(!collapsed))
    setCollapsed(!collapsed)
  }

  function signOut() {
    lockPanel()
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    clearApiCache()
    navigate('/login')
  }

  return (
    <div className={`ap ${collapsed ? 'is-collapsed' : ''}`}>
      <div className="ap-bar">
        <Brand />
        {openIncidents > 0 && <Link to="/incidents">{openIncidents} down</Link>}
        <button type="button" onClick={() => setSearching(true)}>Search</button>
        <button type="button" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>Menu</button>
      </div>
      {menuOpen && <div className="ap-shade" onClick={() => setMenuOpen(false)} />}

      <aside className={`ap-side ${menuOpen ? 'is-open' : ''}`}>
        <Brand />
        <button type="button" className="ap-side-search" onClick={() => setSearching(true)}>
          <span className="ap-word">Search</span>
          <Icon d="M10.5 17a6.5 6.5 0 100-13 6.5 6.5 0 000 13zM15.5 15.5L21 21" />
          <kbd>Ctrl K</kbd>
        </button>

        <nav className="ap-nav" aria-label="Main">
          {GROUPS.map((group) => (
            <ul key={group[0].to}>
              {group.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) => (isActive || (item.also && pathname.startsWith(item.also)) ? 'active' : '')}
                  >
                    <Icon d={item.icon} />
                    <span className="ap-word">{item.label}</span>
                    {item.to === '/incidents' && openIncidents > 0 && (
                      <span className="ap-count" title={`${openIncidents} open`}>{openIncidents}</span>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          ))}
        </nav>

        <div className="ap-side-foot">
          <p title={email}>{email || 'Signed in'}</p>
          {isAdmin && (
            <Link to="/admin" title={collapsed ? 'Admin panel' : undefined}>
              <Icon d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
              <span className="ap-word">Admin panel</span>
            </Link>
          )}
          <button type="button" onClick={signOut} title={collapsed ? 'Sign out' : undefined}>
            <Icon d="M14 4h6v16h-6M3 12h12M11 8l4 4-4 4" />
            <span className="ap-word">Sign out</span>
          </button>
          <button type="button" className="ap-collapse" onClick={toggleCollapsed} title={collapsed ? 'Widen the menu' : undefined}>
            <Icon d="M20 5v14M15 6l-6 6 6 6" />
            <span className="ap-word">{collapsed ? 'Widen the menu' : 'Narrow the menu'}</span>
          </button>
        </div>
      </aside>

      <main className="ap-main">{children}</main>
      {searching && <GlobalSearch onClose={() => setSearching(false)} />}
    </div>
  )
}

export default AppShell
