import React, { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import GoogleLoginButton from '../components/GoogleLoginButton'
import SeoHead from '../components/SeoHead'
import AuthLayout, { Field } from '../components/site/AuthLayout'
import CodeStep from '../components/site/CodeStep'
import { login } from '../services/api'
import { startRobotCheck } from '../utils/robotCheck'
import { authProblem, isEmail, saveSession } from '../utils/session'

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(null) // a code has gone to their address
  const [stranger, setStranger] = useState('') // a Google address with no account
  const navigate = useNavigate()
  const { state } = useLocation()

  useEffect(() => { startRobotCheck().catch(() => {}) }, [])

  function enter(data) {
    saveSession(data)
    navigate(state?.from || '/dashboard', { replace: true })
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setStranger('')
    const address = email.trim().toLowerCase()
    if (!isEmail(address)) {
      setError('That email address doesn’t look right.')
      return
    }

    setLoading(true)
    try {
      const { data } = await login(address, password)
      if (data.waiting) setSent(data)
      else enter(data)
    } catch (err) {
      if (err.response?.status === 401) setError('That email and password don’t match.')
      else setError(authProblem(err, 'That didn’t work. Try again in a moment.'))
      startRobotCheck().catch(() => {}) // ready for the next try
    } finally {
      setLoading(false)
    }
  }

  if (sent) {
    return (
      <AuthLayout title="Confirm it’s you" aside="We ask once, so nobody can use an address that isn’t theirs.">
        <SeoHead title="Sign in | PingBEAT" description="Sign in to see your monitors." robots="noindex, nofollow" />
        <CodeStep sent={sent} onDone={enter} onBack={() => setSent(null)} onAgain={async () => (await login(sent.email, password)).data} />
      </AuthLayout>
    )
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
        {stranger && (
          <p className="st-error" role="alert">
            There’s no PingBEAT account for <span className="st-address">{stranger}</span> yet. <Link to="/register">Create one</Link> first, or sign in with the address you used before.
          </p>
        )}
        <button type="submit" className="lp-btn" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <p className="st-under"><Link to="/forgot-password" state={{ email: email.trim() }}>Forgot your password?</Link></p>

      <div className="st-or">Or use your Google account</div>
      <GoogleLoginButton
        text="signin_with" onSuccess={enter}
        onNew={(person) => { setError(''); setStranger(person.email) }}
        onError={(problem) => { setStranger(''); setError(problem) }}
      />
    </AuthLayout>
  )
}

export default Login
