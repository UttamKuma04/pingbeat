const KNOWN = [
  [/^Not a public address/, () => 'The address is on a private network, which we can’t check'],
  [/^Status code assertion failed: expected (\d+), got (\d+)/, (m) => `It answered ${m[2]} instead of ${m[1]}`],
  [/^Keyword assertion failed: '([\s\S]*)' not found/, (m) => `The page didn’t say “${m[1]}”`],
  [/^Response time assertion failed: took ([\d.]+)ms, max allowed (\d+)ms/, (m) => `It took ${Math.round(m[1])} ms, over the limit of ${m[2]} ms`],
  [/timed out/i, () => 'No answer in time'],
  [/NameResolution|getaddrinfo|Name or service not known|nodename nor servname/i, () => 'The address couldn’t be found'],
  [/refused/i, () => 'The connection was refused'],
  [/certificate|SSLError/i, () => 'There’s a problem with its certificate'],
  [/ConnectionPool|Connection aborted|RemoteDisconnected|Max retries/i, () => 'It couldn’t be reached'],
]

// The checker records why a check failed in its own terms, sometimes as a raw
// connection error. This says it the way you'd tell a colleague.
export function plainReason(text) {
  for (const [pattern, say] of KNOWN) {
    const match = pattern.exec(text || '')
    if (match) return say(match)
  }
  return text || ''
}
