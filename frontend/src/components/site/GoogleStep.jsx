import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { signUpWithGoogle } from '../../services/api'
import { authProblem } from '../../utils/session'
import { Field } from './AuthLayout'

// Google has said who they are. This asks whether they want an account.
function GoogleStep({ person, onDone, onBack }) {
  const [firstName, setFirstName] = useState(person.first_name || '')
  const [agree, setAgree] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      onDone((await signUpWithGoogle(person.credential, firstName.trim(), agree)).data)
    } catch (err) {
      setError(authProblem(err, 'We couldn’t create the account. Try again in a moment.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <p>Google says you’re <strong className="st-address">{person.email}</strong>. You don’t have a PingBEAT account yet.</p>
      <form onSubmit={handleSubmit}>
        <Field label="First name (optional)" name="given-name" autoComplete="given-name" required={false} maxLength={30} value={firstName} onChange={(e) => setFirstName(e.target.value)} />
        <label className="st-tick">
          <input type="checkbox" required checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>I want a PingBEAT account for this address, and alerts sent to it. <Link to="/privacy" target="_blank">How we handle your data</Link></span>
        </label>
        {error && <p className="st-error" role="alert">{error}</p>}
        <button type="submit" className="lp-btn" disabled={busy || !agree}>{busy ? 'Creating your account…' : 'Create account'}</button>
      </form>
      <p className="st-aside"><button type="button" className="st-link" disabled={busy} onClick={onBack}>Go back</button></p>
    </>
  )
}

export default GoogleStep
