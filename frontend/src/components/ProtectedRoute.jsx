import React from 'react'
import { Navigate } from 'react-router-dom'
import SeoHead from './SeoHead'

function ProtectedRoute({ children }) {
  const token = localStorage.getItem('access_token')

  if (!token) {
    return <Navigate to="/login" replace />
  }

  // Every signed-in route is behind this wrapper, so marking it noindex here
  // covers the whole app surface in one place. robots.txt already disallows
  // these paths, but a disallowed URL can still be indexed from inbound links —
  // the meta tag is what actually keeps them out of the index.
  return (
    <>
      <SeoHead robots="noindex, nofollow" />
      {children}
    </>
  )
}

export default ProtectedRoute
