import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import GoogleLoginButton from '../components/GoogleLoginButton'
import SeoHead from '../components/SeoHead'
import AuthLayout, { Field } from '../components/site/AuthLayout'
import { register } from '../services/api'
import { isEmail, saveSession } from '../utils/session'

function Register() {
  const [firstName, setFirstName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [website, setWebsite] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  function enter(data) {
    saveSession(data)
    navigate('/dashboard', { replace: true })
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    const address = email.trim().toLowerCase()
    if (!isEmail(address)) {
      setError('That email address doesn’t look right.')
      return
    }
    if (password !== repeat) {
      setError('The two passwords are different.')
      return
    }

    setLoading(true)
    try {
      const res = await register(address, password, repeat, firstName.trim(), website)
      enter(res.data)
    } catch (err) {
      const data = err.response?.data
      const messages = data && typeof data === 'object'
        ? Object.values(data).flat().filter((m) => typeof m === 'string')
        : []
      setError(err.response
        ? messages.join(' ') || 'We couldn’t create the account. Try again in a moment.'
        : 'We couldn’t reach PingBEAT. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Create an account"
      aside="Give it an address and it starts checking. Each block is a check, and the hollow one is why you’d want to know."
    >
      <SeoHead title="Create an account | PingBEAT" description="Create a free PingBEAT account and add the first page you want watched." robots="noindex, nofollow" />
      <p>Free for up to 10 monitors, no card needed. Been here before? <Link to="/login">Sign in</Link></p>

      <form onSubmit={handleSubmit}>
        <Field label="First name (optional)" name="given-name" autoComplete="given-name" required={false} maxLength={30} value={firstName} onChange={(e) => setFirstName(e.target.value)} />
        <Field label="Email" type="email" name="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label="Password" type="password" name="password" autoComplete="new-password" hint="At least 8 characters, and not just numbers." value={password} onChange={(e) => setPassword(e.target.value)} />
        <Field label="Password again" type="password" name="password2" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} />
        {/* A trap for bots. People can't see it or reach it with the keyboard. */}
        <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px' }}>
          <label>Website <input type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
        </div>
        {error && <p className="st-error" role="alert">{error}</p>}
        <button type="submit" className="lp-btn" disabled={loading}>{loading ? 'Creating your account…' : 'Create account'}</button>
      </form>

      <div className="st-or">Or use your Google account</div>
      <GoogleLoginButton onSuccess={enter} onError={setError} text="signup_with" />
      <p className="st-aside"><Link to="/privacy">How we handle your data</Link></p>
    </AuthLayout>
  )
}

export default Register
