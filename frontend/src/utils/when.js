const TIME = { hour: '2-digit', minute: '2-digit' }

// "today 14:05", "yesterday 09:30", "3 Dec, 09:30"
export function formatWhen(value, now = new Date()) {
  if (!value) return 'never'
  const date = new Date(value)
  const time = date.toLocaleTimeString([], TIME)
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (date.toDateString() === now.toDateString()) return `today ${time}`
  if (date.toDateString() === yesterday.toDateString()) return `yesterday ${time}`

  const day = { day: 'numeric', month: 'short' }
  if (date.getFullYear() !== now.getFullYear()) day.year = 'numeric'
  return `${date.toLocaleDateString([], day)}, ${time}`
}

export function daysUntil(value) {
  return Math.ceil((new Date(value) - new Date()) / 86400000)
}
