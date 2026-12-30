import { clearApiCache } from '../services/api'
import { forgetPanel } from '../services/panelApi'

// Matches what the server accepts, so a typo like "a@b..com" is caught before
// it makes a round trip.
const EMAIL = /^[^\s@.][^\s@]*@[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)+$/

export const isEmail = (value) => EMAIL.test(value)

// Password sign-in returns the tokens at the top level, Google under `tokens`.
export function saveSession(data) {
  clearApiCache()
  forgetPanel()
  localStorage.setItem('access_token', data.access || data.tokens?.access)
  localStorage.setItem('refresh_token', data.refresh || data.tokens?.refresh)
}
