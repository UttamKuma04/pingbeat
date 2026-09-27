import React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
// Aliased: this app already has an "Analytics" page component (the in-product
// monitoring dashboard), which is a different thing entirely.
import { Analytics as VercelAnalytics } from '@vercel/analytics/react'
import Login from './pages/Login'
import Register from './pages/Register'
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
import NotFoundPage from './pages/NotFoundPage'
import ProtectedRoute from './components/ProtectedRoute'

// A dedicated route element (rather than a value computed once in App) so
// localStorage is re-read fresh every time "/" is navigated to, reflecting
// login/logout that happened without a full page reload.
function HomeRoute() {
  const isAuthenticated = !!localStorage.getItem('access_token')
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : <LandingPage />
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/status/:slug" element={<StatusPage />} />
        <Route path="/about" element={<AboutPage />} />
        {/* SEO: Comparison pages — highest-intent traffic */}
        <Route path="/compare" element={<CompareHubPage />} />
        <Route path="/compare/pingbeat-vs-:slug" element={<ComparePage />} />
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
        <Route
          path="/apm/doc"
          element={<ApmSdkDocs />}
        />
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
      <VercelAnalytics />
    </BrowserRouter>
  )
}

export default App
