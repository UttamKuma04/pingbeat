import React, { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
// Aliased: this app already has an "Analytics" page component (the in-product
// monitoring dashboard), which is a different thing entirely.
import { Analytics as VercelAnalytics } from '@vercel/analytics/react'
import Login from './pages/Login'
import Register from './pages/Register'
import ForgotPassword from './pages/ForgotPassword'
import Dashboard from './pages/Dashboard'
import CreateMonitor from './pages/CreateMonitor'
import MonitorDetail from './pages/MonitorDetail'
import Analytics from './pages/Analytics'
import ApmDashboard from './pages/ApmDashboard'
import ApmSdkDocs from './pages/ApmSdkDocs'
import StatusPageManager from './pages/StatusPageManager'
import StatusPage from './pages/StatusPage'
import IncidentsPage from './pages/IncidentsPage'
import LogsExplorer from './pages/LogsExplorer'
import SettingsPage from './pages/SettingsPage'
import LandingPage from './pages/LandingPage'
import AboutPage from './pages/AboutPage'
import ComparePage from './pages/ComparePage'
import CompareHubPage from './pages/CompareHubPage'
import CookiesPage from './pages/CookiesPage'
import ContactPage from './pages/ContactPage'
import PrivacyPage from './pages/PrivacyPage'
import TopicPage from './pages/TopicPage'
import { TOPICS } from './data/topics'
import NotFoundPage from './pages/NotFoundPage'
import ProtectedRoute from './components/ProtectedRoute'
import UnsubscribePage from './pages/UnsubscribePage'
import CookieNotice from './components/site/CookieNotice'

// Its own file, so visitors never download it.
const AdminPanel = lazy(() => import('./pages/admin/AdminPanel'))

// A dedicated route element (rather than a value computed once in App) so
// localStorage is re-read fresh every time "/" is navigated to, reflecting
// login/logout that happened without a full page reload.
function HomeRoute() {
  const isAuthenticated = !!localStorage.getItem('access_token')
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : <LandingPage />
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/status/:slug" element={<StatusPage />} />
      <Route path="/about" element={<AboutPage />} />
      {/* SEO: Comparison pages — highest-intent traffic */}
      <Route path="/compare" element={<CompareHubPage />} />
      {/* A route parameter has to fill the whole segment, so ComparePage takes
          "pingbeat-vs-pingdom" apart itself. */}
      <Route path="/compare/:page" element={<ComparePage />} />
      <Route path="/cookies" element={<CookiesPage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/unsubscribe" element={<UnsubscribePage />} />
      <Route path="/admin/*" element={<Suspense fallback={null}><AdminPanel /></Suspense>} />
      {Object.keys(TOPICS).map((slug) => <Route key={slug} path={`/${slug}`} element={<TopicPage slug={slug} />} />)}
      <Route path="/" element={<HomeRoute />} />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute title="Monitors">
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/analytics"
        element={
          <ProtectedRoute title="Trends">
            <Analytics />
          </ProtectedRoute>
        }
      />
      <Route
        path="/apm/doc"
        element={<ApmSdkDocs />}
      />
      <Route path="/apm/docs" element={<Navigate to="/apm/doc" replace />} />
      <Route
        path="/apm"
        element={
          <ProtectedRoute title="Requests">
            <ApmDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/incidents"
        element={
          <ProtectedRoute title="Incidents">
            <IncidentsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/logs"
        element={
          <ProtectedRoute title="Check log">
            <LogsExplorer />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute title="Settings">
            <SettingsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/status-pages"
        element={
          <ProtectedRoute title="Status pages">
            <StatusPageManager />
          </ProtectedRoute>
        }
      />
      <Route
        path="/monitors/new"
        element={
          <ProtectedRoute title="New monitor">
            <CreateMonitor key="new" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/monitors/:id"
        element={
          <ProtectedRoute title="Monitor">
            <MonitorDetail />
          </ProtectedRoute>
        }
      />
      <Route
        path="/monitors/:id/edit"
        element={
          <ProtectedRoute title="Edit monitor">
            <CreateMonitor key="edit" />
          </ProtectedRoute>
        }
      />
      {/* The build writes this one to 404.html, which the host sends with a real 404. */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
      <CookieNotice />
      <VercelAnalytics />
    </BrowserRouter>
  )
}

export default App
