import { clearApiCache } from '../services/api'
import { forgetPanel } from '../services/panelApi'

// Matches what the server accepts, so a typo like "a@b..com" is caught before
// it makes a round trip.
const EMAIL = /^[^\s@.][^\s@]*@[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)+$/

export const isEmail = (value) => EMAIL.test(value)

// What to tell someone when signing in or up doesn't work.
export function authProblem(error, fallback) {
  if (!error.response) return 'We couldn’t reach PingBEAT. Check your connection and try again.'
  const { status, data } = error.response
  const said = data && typeof data === 'object' ? Object.values(data).flat().filter((item) => typeof item === 'string').join(' ') : ''
  if (status === 429 && /throttled/.test(said)) return 'Too many tries at once. Wait a minute and try again.'
  return said || fallback
}

// Password sign-in returns the tokens at the top level, Google under `tokens`.
export function saveSession(data) {
  clearApiCache()
  forgetPanel()
  localStorage.setItem('access_token', data.access || data.tokens?.access)
  localStorage.setItem('refresh_token', data.refresh || data.tokens?.refresh)
}
