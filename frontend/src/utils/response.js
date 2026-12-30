// List endpoints answer with either a plain array or a paginated object.
export function rowsOf(res) {
  return res.data.results || res.data || []
}

export function countOf(res) {
  return typeof res.data.count === 'number' ? res.data.count : rowsOf(res).length
}

// Turns a validation response into something a person can read.
export function errorText(err, fallback) {
  const data = err?.response?.data
  if (!err?.response) return 'We couldn’t reach the server. Check your connection and try again.'
  if (typeof data === 'string' && data.length < 200) return data
  if (!data || typeof data !== 'object') return fallback
  if (data.detail) return [data.detail].flat().join(' ')

  const messages = Object.entries(data).flatMap(([key, value]) =>
    [value].flat()
      .filter((item) => typeof item === 'string')
      .map((item) => (key === 'non_field_errors' ? item : `${key.replace(/_/g, ' ')}: ${item}`))
  )
  return messages.join(' ') || fallback
}
