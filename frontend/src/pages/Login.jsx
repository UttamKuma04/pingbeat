import React, { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import GoogleLoginButton from '../components/GoogleLoginButton'
import SeoHead from '../components/SeoHead'
import AuthLayout, { Field } from '../components/site/AuthLayout'
import { login } from '../services/api'
import { isEmail, saveSession } from '../utils/session'

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const { state } = useLocation()

  function enter(data) {
    saveSession(data)
    navigate(state?.from || '/dashboard', { replace: true })
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    const address = email.trim().toLowerCase()
    if (!isEmail(address)) {
      setError('That email address doesn’t look right.')
      return
    }

    setLoading(true)
    try {
      const res = await login(address, password)
      enter(res.data)
    } catch (err) {
      const data = err.response?.data
      if (!err.response) setError('We couldn’t reach PingBEAT. Check your connection and try again.')
      else if (err.response.status === 401) setError('That email and password don’t match.')
      else setError([data?.detail || data?.email].flat().filter(Boolean).join(' ') || 'That didn’t work. Try again in a moment.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Sign in"
      aside="Each block is a check. The hollow one didn’t get an answer, and somebody got a message about it."
    >
      <SeoHead title="Sign in | PingBEAT" description="Sign in to see your monitors." robots="noindex, nofollow" />
      <p>New here? <Link to="/register">Create an account</Link></p>

      <form onSubmit={handleSubmit}>
        <Field label="Email" type="email" name="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label="Password" type="password" name="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="st-error" role="alert">{error}</p>}
        <button type="submit" className="lp-btn" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}</button>
      </form>

      <div className="st-or">Or use your Google account</div>
      <GoogleLoginButton onSuccess={enter} onError={setError} text="signin_with" />
    </AuthLayout>
  )
}

export default Login
