import React, { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
// Aliased: this app already has an "Analytics" page component (the in-product
// monitoring dashboard), which is a different thing entirely.
import { Analytics as VercelAnalytics } from '@vercel/analytics/react'
import ProtectedRoute from './components/ProtectedRoute'

/*
 * Route-level code splitting.
 *
 * Everything used to ship in one 549 KB chunk, so a first-time visitor to "/"
 * downloaded the dashboard, the APM views and the 1000-line SDK docs page
 * before the landing page could paint. The marketing entry points stay in the
 * main chunk (they are the first thing most visitors see, and a Suspense flash
 * on the homepage would cost more than it saves); everything behind auth, and
 * the long-tail content pages, load on demand.
 */
import LandingPage from './pages/LandingPage'
import NotFoundPage from './pages/NotFoundPage'

const Login = lazy(() => import('./pages/Login'))
const Register = lazy(() => import('./pages/Register'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const CreateMonitor = lazy(() => import('./pages/CreateMonitor'))
const MonitorDetail = lazy(() => import('./pages/MonitorDetail'))
const Analytics = lazy(() => import('./pages/Analytics'))
const ApmDashboard = lazy(() => import('./pages/ApmDashboard'))
const ApmSdkDocs = lazy(() => import('./pages/ApmSdkDocs'))
const StatusPageManager = lazy(() => import('./pages/StatusPageManager'))
const StatusPage = lazy(() => import('./pages/StatusPage'))
const IncidentsPage = lazy(() => import('./pages/IncidentsPage'))
const LogsExplorer = lazy(() => import('./pages/LogsExplorer'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))
const AboutPage = lazy(() => import('./pages/AboutPage'))
const ComparePage = lazy(() => import('./pages/ComparePage'))
const CompareHubPage = lazy(() => import('./pages/CompareHubPage'))
const SelfHostingPage = lazy(() => import('./pages/SelfHostingPage'))
const StyleguidePage = lazy(() => import('./pages/StyleguidePage'))

// A dedicated route element (rather than a value computed once in App) so
// localStorage is re-read fresh every time "/" is navigated to, reflecting
// login/logout that happened without a full page reload.
function HomeRoute() {
  const isAuthenticated = !!localStorage.getItem('access_token')
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : <LandingPage />
}

// Deliberately a bare dark panel rather than a spinner: chunks load in well
// under the time a spinner would need to stop looking like a glitch.
function RouteFallback() {
  return <div className="min-h-screen bg-surface-0" aria-busy="true" />
}

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/status/:slug" element={<StatusPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/self-hosting" element={<SelfHostingPage />} />
          {/* Internal design-system reference. noindex, not in the sitemap. */}
          <Route path="/_styleguide" element={<StyleguidePage />} />
          {/* SEO: Comparison pages — highest-intent traffic */}
          <Route path="/compare" element={<CompareHubPage />} />
          {/*
            Must be a whole-segment param. React Router 6 only matches a
            dynamic segment that occupies an entire path segment, so the
            previous "/compare/pingbeat-vs-:slug" returned null for every URL
            and all five comparison pages rendered the 404 instead. The
            published URLs are unchanged; ComparePage strips the
            "pingbeat-vs-" prefix itself.
          */}
          <Route path="/compare/:comparison" element={<ComparePage />} />
          <Route path="/" element={<HomeRoute />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/analytics"
            element={
              <ProtectedRoute>
                <Analytics />
              </ProtectedRoute>
            }
          />
          <Route path="/apm/doc" element={<ApmSdkDocs />} />
          <Route path="/apm/docs" element={<Navigate to="/apm/doc" replace />} />
          <Route
            path="/apm"
            element={
              <ProtectedRoute>
                <ApmDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/incidents"
            element={
              <ProtectedRoute>
                <IncidentsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/logs"
            element={
              <ProtectedRoute>
                <LogsExplorer />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/status-pages"
            element={
              <ProtectedRoute>
                <StatusPageManager />
              </ProtectedRoute>
            }
          />
          <Route
            path="/monitors/new"
            element={
              <ProtectedRoute>
                <CreateMonitor />
              </ProtectedRoute>
            }
          />
          <Route
            path="/monitors/:id"
            element={
              <ProtectedRoute>
                <MonitorDetail />
              </ProtectedRoute>
            }
          />
          <Route
            path="/monitors/:id/edit"
            element={
              <ProtectedRoute>
                <CreateMonitor editMode />
              </ProtectedRoute>
            }
          />
          {/*
            Unknown URLs render a real 404 page carrying "noindex" rather than
            redirecting to "/". Vercel serves index.html with a 200 for every
            path, so a redirect made every typo'd or stale URL look like a
            duplicate of the landing page (a soft 404 in Search Console); the
            noindex page is what tells crawlers to drop the URL instead.
          */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
      <VercelAnalytics />
    </BrowserRouter>
  )
}

export default App
