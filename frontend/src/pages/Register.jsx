import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import GoogleLoginButton from '../components/GoogleLoginButton'
import SeoHead from '../components/SeoHead'
import AuthLayout, { Field } from '../components/site/AuthLayout'
import CodeStep from '../components/site/CodeStep'
import GoogleStep from '../components/site/GoogleStep'
import { register } from '../services/api'
import { startRobotCheck } from '../utils/robotCheck'
import { authProblem, isEmail, saveSession } from '../utils/session'

function Register() {
  const [firstName, setFirstName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [website, setWebsite] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(null) // a code has gone to their address
  const [person, setPerson] = useState(null) // Google has said who they are
  const navigate = useNavigate()

  useEffect(() => { startRobotCheck().catch(() => {}) }, [])

  function enter(data) {
    saveSession(data)
    navigate('/dashboard', { replace: true })
  }

  const ask = (address) => register(address, password, repeat, firstName.trim(), website)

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
      const { data } = await ask(address)
      if (data.waiting) setSent(data)
      else enter(data)
    } catch (err) {
      setError(authProblem(err, 'We couldn’t create the account. Try again in a moment.'))
      startRobotCheck().catch(() => {}) // ready for the next try
    } finally {
      setLoading(false)
    }
  }

  const seo = <SeoHead title="Create an account | PingBEAT" description="Create a free PingBEAT account and add the first page you want watched." robots="noindex, nofollow" />

  if (sent) {
    return (
      <AuthLayout title="Check your email" aside="Alerts go to this address, so it’s worth knowing they’ll arrive.">
        {seo}
        <CodeStep sent={sent} onDone={enter} onBack={() => setSent(null)} onAgain={async () => (await ask(sent.email)).data} />
      </AuthLayout>
    )
  }
  if (person) {
    return (
      <AuthLayout title="Create your account?" aside="One more step, so nobody gets an account by accident.">
        {seo}
        <GoogleStep person={person} onDone={enter} onBack={() => setPerson(null)} />
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Create an account"
      aside="Give it an address and it starts checking. Each block is a check, and the hollow one is why you’d want to know."
    >
      {seo}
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
      <GoogleLoginButton text="signup_with" onSuccess={enter} onNew={setPerson} onError={setError} />
      <p className="st-aside"><Link to="/privacy">How we handle your data</Link></p>
    </AuthLayout>
  )
}

export default Register
