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
import { register, clearApiCache } from '../services/api'
import SeoHead from '../components/SeoHead'

// Rejects consecutive dots and malformed domain labels that the previous
// looser pattern let through but the backend's Django EmailValidator rejects
// (e.g. "a@b..com", "a@-b.com"), avoiding an avoidable round trip.
const EMAIL_PATTERN = /^[^\s@.][^\s@]*@[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)+$/

function Register() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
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

    if (password !== password2) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)

    try {
      const res = await register(normalizedEmail, password, password2)
      saveTokens(res.data)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      if (err.response && err.response.data) {
        const data = err.response.data
        // Collect all error messages
        const messages = []
        for (const key in data) {
          if (Array.isArray(data[key])) {
            messages.push(...data[key])
          } else if (typeof data[key] === 'string') {
            messages.push(data[key])
          }
        }
        setError(messages.join(' ') || 'Registration failed. Please try again.')
      } else {
        setError('Network error. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      eyebrow="Create account"
      title="Start with one monitor."
      lead="Add an endpoint, pick an interval, choose where alerts go."
      asideCopy="Every check PingBEAT runs becomes a row you can query — uptime, response time, certificate expiry and the incidents they produced."
      footer={
        <p>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-brand-400 hover:text-brand-500">
            Sign in
          </Link>
        </p>
      }
    >
      <SeoHead
        title="Create an account — PingBEAT"
        description="Create a PingBEAT account to start monitoring endpoints, tracking certificate expiry and routing alerts."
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
            autoComplete="new-password"
            className={authField}
            placeholder="Create a password"
          />
        </div>

        <div>
          <label htmlFor="password2" className={authLabel}>
            Confirm password
          </label>
          <input
            id="password2"
            type="password"
            value={password2}
            onChange={(e) => setPassword2(e.target.value)}
            required
            autoComplete="new-password"
            className={authField}
            placeholder="Repeat the password"
          />
        </div>

        <AuthSubmit loading={loading} loadingLabel="Creating account…">
          Create account
        </AuthSubmit>
      </form>

      <AuthDivider />

      <GoogleLoginButton onSuccess={handleAuthSuccess} onError={setError} text="signup_with" />
    </AuthLayout>
  )
}

export default Register
