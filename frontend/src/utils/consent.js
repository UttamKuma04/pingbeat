import { useSyncExternalStore } from 'react'

const KEY = 'pinbeat_cookies'
const YEAR = 365 * 24 * 60 * 60 * 1000
const listeners = new Set()

// 'yes', 'no', or null when they haven't said. We ask again after a year.
export function readConsent() {
  const [choice, at] = (localStorage.getItem(KEY) || '').split(':')
  return (choice === 'yes' || choice === 'no') && Date.now() - Number(at) < YEAR ? choice : null
}

export function saveConsent(choice) {
  localStorage.setItem(KEY, `${choice}:${Date.now()}`)
  listeners.forEach((listener) => listener())
}

function subscribe(listener) {
  listeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

export const useConsent = () => useSyncExternalStore(subscribe, readConsent, () => null)
