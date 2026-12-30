import React, { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import SeoHead from '../components/SeoHead'
import AuthLayout, { Field } from '../components/site/AuthLayout'
import { askForReset, resetPassword } from '../services/api'
import { startRobotCheck } from '../utils/robotCheck'
import { authProblem, isEmail, saveSession } from '../utils/session'

// First the address, then the code we sent to it along with a new password.
function ForgotPassword() {
  const { state } = useLocation()
  const [email, setEmail] = useState(state?.email || '')
  const [sent, setSent] = useState(null)
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()

  useEffect(() => { startRobotCheck().catch(() => {}) }, [])

  async function run(job) {
    setError('')
    setNote('')
    setBusy(true)
    try {
      await job()
    } catch (err) {
      setError(authProblem(err, 'That didn’t work. Try again in a moment.'))
      startRobotCheck().catch(() => {}) // ready for the next try
    } finally {
      setBusy(false)
    }
  }

  function handleAsk(e) {
    e.preventDefault()
    const address = email.trim().toLowerCase()
    if (!isEmail(address)) {
      setError('That email address doesn’t look right.')
      return
    }
    run(async () => setSent((await askForReset(address)).data))
  }

  const again = () => run(async () => {
    setSent((await askForReset(sent.email)).data)
    setCode('')
    setNote('A new code is on its way.')
  })

  function handleReset(e) {
    e.preventDefault()
    if (password !== repeat) {
      setError('The two passwords are different.')
      return
    }
    run(async () => {
      saveSession((await resetPassword(sent.waiting, code, password)).data)
      navigate('/dashboard', { replace: true })
    })
  }

  function back() {
    setSent(null)
    setCode('')
    setError('')
    setNote('')
  }

  const problem = error && <p className="st-error" role="alert">{error}</p>

  return (
    <AuthLayout title={sent ? 'Choose a new password' : 'Forgot your password?'} aside="Your monitors carry on being checked while you’re locked out.">
      <SeoHead title="Reset your password | PingBEAT" description="Choose a new password for your PingBEAT account." robots="noindex, nofollow" />
      {!sent ? (
        <>
          <p>Give us your email address and we’ll send you a code. Remembered it? <Link to="/login">Sign in</Link></p>
          <form key="ask" onSubmit={handleAsk}>
            <Field label="Email" type="email" name="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            {problem}
            <button type="submit" className="lp-btn" disabled={busy}>{busy ? 'One moment…' : 'Send me a code'}</button>
          </form>
        </>
      ) : (
        <>
          <p>If <strong className="st-address">{sent.email}</strong> has a PingBEAT account, we’ve sent it a 6-digit code. It works for 15 minutes.</p>
          <form key="reset" onSubmit={handleReset}>
            <Field
              label="Code" name="code" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={12}
              hint="Not there? Look in Spam, and mark it “Not spam” so that our alerts reach you."
              value={code} onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ''))}
            />
            <Field label="New password" type="password" name="password" autoComplete="new-password" hint="At least 8 characters, and not just numbers." value={password} onChange={(e) => setPassword(e.target.value)} />
            <Field label="New password again" type="password" name="password2" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} />
            {problem}
            <p role="status">{note}</p>
            <button type="submit" className="lp-btn" disabled={busy || code.replace(/ /g, '').length !== 6}>{busy ? 'One moment…' : 'Save and sign in'}</button>
          </form>
          <p className="st-aside">
            <button type="button" className="st-link" disabled={busy} onClick={again}>Send a new code</button>
            <button type="button" className="st-link" disabled={busy} onClick={back}>Go back</button>
          </p>
        </>
      )}
    </AuthLayout>
  )
}

export default ForgotPassword
