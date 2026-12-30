import React, { useState } from 'react'
import { confirmEmail } from '../../services/api'
import { authProblem } from '../../utils/session'
import { Field } from './AuthLayout'

// Where the emailed code is typed in. `sent` is what the server said when it sent one.
// `onAgain` asks for another and returns the same thing.
function CodeStep({ sent, onDone, onAgain, onBack }) {
  const [now, setNow] = useState(sent)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  async function run(job, fallback) {
    setError('')
    setNote('')
    setBusy(true)
    try {
      await job()
    } catch (err) {
      setError(authProblem(err, fallback))
    } finally {
      setBusy(false)
    }
  }

  function handleSubmit(e) {
    e.preventDefault()
    run(async () => onDone((await confirmEmail(now.waiting, code)).data), 'That didn’t work. Try again in a moment.')
  }

  const again = () => run(async () => {
    setNow(await onAgain())
    setCode('')
    setNote('A new code is on its way. The old one still works too.')
  }, 'We couldn’t send another code. Try again in a moment.')

  return (
    <>
      <p>We’ve sent a 6-digit code to <strong className="st-address">{now.email}</strong>. It works for 15 minutes.</p>
      <form onSubmit={handleSubmit}>
        <Field
          label="Code" name="code" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={12}
          hint="Not there? Look in Spam, and mark it “Not spam” so that our alerts reach you."
          value={code} onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ''))}
        />
        {error && <p className="st-error" role="alert">{error}</p>}
        <p role="status">{note}</p>
        <button type="submit" className="lp-btn" disabled={busy || code.replace(/ /g, '').length !== 6}>{busy ? 'One moment…' : 'Confirm'}</button>
      </form>
      <p className="st-aside">
        <button type="button" className="st-link" disabled={busy} onClick={again}>Send a new code</button>
        <button type="button" className="st-link" disabled={busy} onClick={onBack}>Go back</button>
      </p>
    </>
  )
}

export default CodeStep
