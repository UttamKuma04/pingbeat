import React from 'react'
import useNowTick from '../../hooks/useNowTick'
import { formatSpan } from '../../utils/duration'

export const STATE_WORDS = {
  up: 'Up',
  down: 'Down',
  maintenance: 'Planned work',
  paused: 'Paused',
  unknown: 'Not checked yet',
}

export function monitorState(monitor) {
  const status = String(monitor.current_status || '').toLowerCase()
  if (STATE_WORDS[status]) return status
  if (monitor.is_active === false) return 'paused'
  if (monitor.is_up === true) return 'up'
  if (monitor.is_up === false) return 'down'
  return 'unknown'
}

export function checkState(log) {
  if (log.status === 'maintenance') return 'maintenance'
  if (log.is_up === true) return 'up'
  if (log.is_up === false) return 'down'
  return 'unknown'
}

export function Mark({ state }) {
  return <span className={`ap-mark is-${state}`} aria-hidden="true" />
}

export function State({ state, children }) {
  return (
    <span className={`ap-state is-${state}`}>
      <Mark state={state} />
      {children || STATE_WORDS[state]}
    </span>
  )
}

// How long since a moment, kept current. Every one on the page shares a timer.
export function Since({ start }) {
  const now = useNowTick()
  return formatSpan((now - new Date(start).getTime()) / 1000)
}

export function hasSpan(monitor) {
  const state = monitorState(monitor)
  return Boolean(monitor.status_changed_at) && (state === 'up' || state === 'down')
}
