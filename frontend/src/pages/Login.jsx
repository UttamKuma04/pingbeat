import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AuthLayout, {
  AuthDivider,
  AuthError,
  authField,
  authLabel,
  AuthSubmit,
} from '../components/marketing/AuthLayout'
import GoogleLoginButton from '../components/GoogleLoginButton'
import { login, clearApiCache } from '../services/api'
import SeoHead from '../components/SeoHead'

// Rejects consecutive dots and malformed domain labels that the previous
// looser pattern let through but the backend's Django EmailValidator rejects
// (e.g. "a@b..com", "a@-b.com"), avoiding an avoidable round trip.
const EMAIL_PATTERN = /^[^\s@.][^\s@]*@[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)+$/

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  function saveTokens(data) {
    const accessToken = data.access || data.tokens?.access
    const refreshToken = data.refresh || data.tokens?.refresh

    clearApiCache()
    localStorage.setItem('access_token', accessToken)
    localStorage.setItem('refresh_token', refreshToken)
  }

  function handleAuthSuccess(data) {
    saveTokens(data)
    navigate('/dashboard', { replace: true })
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    const normalizedEmail = email.trim().toLowerCase()

    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setError('Please enter a valid email address.')
      return
    }

    setLoading(true)

    try {
      const res = await login(normalizedEmail, password)
      saveTokens(res.data)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      if (err.response && err.response.data) {
        const data = err.response.data
        if (data.detail) {
          setError(data.detail)
        } else if (data.email) {
          setError(Array.isArray(data.email) ? data.email.join(' ') : data.email)
        } else {
          setError('Invalid credentials. Please try again.')
        }
      } else {
        setError('Network error. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      eyebrow="Sign in"
      title="Welcome back."
      lead="Pick up where your monitors left off."
      asideCopy="Ninety days of check results, kept as rows in your own database — not a counter that resets when you change plans."
      footer={
        <p>
          No account yet?{' '}
          <Link to="/register" className="font-medium text-brand-400 hover:text-brand-500">
            Create one
          </Link>
        </p>
      }
    >
      <SeoHead
        title="Sign in — PingBEAT"
        description="Sign in to your PingBEAT dashboard to manage monitors, incidents and alert routing."
        robots="noindex, nofollow"
      />

      <AuthError>{error}</AuthError>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="email" className={authLabel}>
            Email
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            className={authField}
            placeholder="you@example.com"
          />
        </div>

        <div>
          <label htmlFor="password" className={authLabel}>
            Password
          </label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            className={authField}
            placeholder="Your password"
          />
        </div>

        <AuthSubmit loading={loading} loadingLabel="Signing in…">
          Sign in
        </AuthSubmit>
      </form>

      <AuthDivider />

      <GoogleLoginButton onSuccess={handleAuthSuccess} onError={setError} text="signin_with" />
    </AuthLayout>
  )
}

export default Login
