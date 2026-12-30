import React from 'react'
import { Navigate } from 'react-router-dom'
import AppShell from './app/AppShell'
import SeoHead from './SeoHead'

function ProtectedRoute({ title, children }) {
  if (!localStorage.getItem('access_token')) {
    return <Navigate to="/login" replace />
  }

  // Every signed-in route is behind this wrapper, so marking it noindex here
  // covers the whole app surface in one place. robots.txt already disallows
  // these paths, but a disallowed URL can still be indexed from inbound links —
  // the meta tag is what actually keeps them out of the index.
  return (
    <>
      <SeoHead title={`${title} · PingBEAT`} robots="noindex, nofollow" />
      <AppShell>{children}</AppShell>
    </>
  )
}

export default ProtectedRoute
