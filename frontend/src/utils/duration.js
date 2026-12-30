// One way of writing a length of time, used everywhere: the two largest units,
// so a short outage keeps its seconds and a long one does not.
export function formatSpan(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds))
  if (s < 60) return `${s} sec`

  const minutes = Math.floor(s / 60)
  if (minutes < 60) return s % 60 ? `${minutes} min ${s % 60} sec` : `${minutes} min`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`

  const days = Math.floor(hours / 24)
  const label = days === 1 ? '1 day' : `${days} days`
  return hours % 24 ? `${label} ${hours % 24} h` : label
}
