import React from 'react'
import { Link } from 'react-router-dom'

function BrandLogo({ to = '/' }) {
  return (
    <Link to={to} className="inline-flex items-center">
      <img src="/logo.svg" alt="PingBEAT" width="157" height="36" className="h-9 w-auto object-contain" />
    </Link>
  )
}

export default BrandLogo
