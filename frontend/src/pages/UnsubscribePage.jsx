import React, { useEffect, useState } from 'react'
import SeoHead from '../components/SeoHead'
import SiteShell from '../components/site/SiteShell'
import { setUnsubscribed } from '../services/panelApi'
import { errorText } from '../utils/response'

function UnsubscribePage() {
  const [token, setToken] = useState('')
  const [state, setState] = useState('asking') // asking, off, on
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => setToken(window.location.hash.slice(1)), [])

  async function change(off) {
    setBusy(true)
    setError('')
    try {
      await setUnsubscribed(token, off)
      setState(off ? 'off' : 'on')
    } catch (err) {
      setError(errorText(err, 'That didn’t work. Try again in a moment.'))
    } finally {
      setBusy(false)
    }
  }

  const words = {
    asking: ['Stop emails about PingBEAT?', 'You won’t get news from us any more. Alerts about your monitors carry on as they are.'],
    off: ['You’re off the list', 'We won’t send you news. Alerts about your monitors carry on as they are.'],
    on: ['You’re back on the list', 'We’ll email you when there’s something worth telling you.'],
  }[state]

  return (
    <SiteShell>
      <SeoHead title="Stop emails | PingBEAT" description="Stop getting news from PingBEAT." robots="noindex, nofollow" />
      <header className="st-top">
        <div className="lp-wrap">
          <h1>{words[0]}</h1>
          <p role="status">{words[1]}</p>
          {error && <p className="st-error" role="alert">{error}</p>}
          <p>
            <button type="button" className="lp-btn" disabled={busy || !token} onClick={() => change(state !== 'off')}>
              {state === 'off' ? 'Put me back on' : 'Stop these emails'}
            </button>
          </p>
        </div>
      </header>
    </SiteShell>
  )
}

export default UnsubscribePage
