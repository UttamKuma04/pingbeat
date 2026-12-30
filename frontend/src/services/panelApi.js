import axios from 'axios'
import api from './api'

// The panel has its own token, on top of the normal sign-in, and it's gone
// when the tab closes. The server ends it after 30 quiet minutes.
const KEY = 'pinbeat_panel'

const panel = axios.create({ baseURL: `${api.defaults.baseURL}/panel` })
let onLocked = () => {}

export const isUnlocked = () => Boolean(sessionStorage.getItem(KEY))
export const forgetPanel = () => sessionStorage.removeItem(KEY)
export const whenLocked = (callback) => { onLocked = callback }

panel.interceptors.request.use((config) => {
  config.headers.Authorization ||= `Panel ${sessionStorage.getItem(KEY)}`
  return config
})

panel.interceptors.response.use((response) => response, (error) => {
  if (error.response?.status === 401) {
    forgetPanel()
    onLocked()
  }
  return Promise.reject(error)
})

export const checkAdmin = () => api.get('/panel/unlock/')

export async function unlockPanel(code) {
  const res = await api.post('/panel/unlock/', { code })
  sessionStorage.setItem(KEY, res.data.token)
}

export function lockPanel() {
  const token = sessionStorage.getItem(KEY)
  if (!token) return
  forgetPanel()
  // Handed over here, because the request goes out after it's been forgotten.
  panel.post('/lock/', null, { headers: { Authorization: `Panel ${token}` } }).catch(() => {})
}

export const setUnsubscribed = (token, unsubscribed) =>
  axios.post(`${api.defaults.baseURL}/unsubscribe/${encodeURIComponent(token)}/`, { undo: !unsubscribed })

export default panel
