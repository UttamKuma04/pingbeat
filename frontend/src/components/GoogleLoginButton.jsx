import React, { useEffect, useRef, useState } from 'react'
import { GOOGLE_CLIENT_ID, loginWithGoogle } from '../services/api'
import { authProblem } from '../utils/session'

const GOOGLE_SCRIPT_SRC = 'https://accounts.google.com/gsi/client'
let googleScriptPromise = null

function loadGoogleIdentityScript() {
  if (window.google?.accounts?.id) {
    return Promise.resolve()
  }

  if (googleScriptPromise) {
    return googleScriptPromise
  }

  googleScriptPromise = new Promise((resolve, reject) => {
    const existingScript = document.querySelector(`script[src="${GOOGLE_SCRIPT_SRC}"]`)

    if (existingScript) {
      existingScript.addEventListener('load', resolve, { once: true })
      existingScript.addEventListener('error', reject, { once: true })
      return
    }

    const script = document.createElement('script')
    script.src = GOOGLE_SCRIPT_SRC
    script.async = true
    script.defer = true
    script.onload = resolve
    script.onerror = reject
    document.head.appendChild(script)
  })

  return googleScriptPromise
}

// `onNew` gets Google's word on who they are, when they have no account yet.
function GoogleLoginButton({ onSuccess, onNew, onError, text = 'continue_with' }) {
  const buttonRef = useRef(null)
  const mountedRef = useRef(false)
  const [unavailable, setUnavailable] = useState(false)
  const onSuccessRef = useRef(onSuccess)
  const onNewRef = useRef(onNew)
  const onErrorRef = useRef(onError)

  useEffect(() => {
    onSuccessRef.current = onSuccess
  }, [onSuccess])

  useEffect(() => {
    onNewRef.current = onNew
  }, [onNew])

  useEffect(() => {
    onErrorRef.current = onError
  }, [onError])

  useEffect(() => {
    mountedRef.current = true
    let cancelled = false

    async function renderGoogleButton() {
      try {
        await loadGoogleIdentityScript()

        if (cancelled || !buttonRef.current) {
          return
        }

        buttonRef.current.innerHTML = ''
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: async (response) => {
            if (!response?.credential) {
              onErrorRef.current?.('Google didn’t confirm who you are. Try again.')
              return
            }

            try {
              const res = await loginWithGoogle(response.credential)
              if (mountedRef.current) {
                onSuccessRef.current?.(res.data)
              }
            } catch (error) {
              if (!mountedRef.current) return
              const data = error.response?.data
              if (data?.no_account) onNewRef.current?.({ ...data, credential: response.credential })
              else onErrorRef.current?.(authProblem(error, 'Google sign-in didn’t work. Try again.'))
            }
          },
        })

        const width = Math.min(buttonRef.current.clientWidth || 320, 400)
        window.google.accounts.id.renderButton(buttonRef.current, {
          theme: 'outline',
          size: 'large',
          text,
          shape: 'rectangular',
          width,
        })
      } catch (error) {
        if (mountedRef.current) {
          setUnavailable(true)
        }
      }
    }

    renderGoogleButton()

    return () => {
      cancelled = true
      mountedRef.current = false
      if (buttonRef.current) {
        buttonRef.current.innerHTML = ''
      }
    }
  }, [text])

  return (
    <div className="w-full">
      {unavailable
        ? <p>It isn’t loading right now. You can still use your email.</p>
        : <div ref={buttonRef} className="flex min-h-[44px] w-full justify-start" />}
    </div>
  )
}

export default GoogleLoginButton
