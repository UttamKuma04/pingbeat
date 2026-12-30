// SHA-256 of some short text, giving only the first 32 bits. The browser's own
// (crypto.subtle) has to be waited for each time, which is far too slow for the
// thousands that robotCheck.js needs.
const K = new Int32Array(64)
const START = new Int32Array(8)

// Both tables are the first 32 bits after the point of the roots of the first primes.
for (let n = 2, found = 0; found < 64; n += 1) {
  let prime = true
  for (let d = 2; d * d <= n; d += 1) if (n % d === 0) prime = false
  if (prime) {
    if (found < 8) START[found] = ((Math.sqrt(n) % 1) * 2 ** 32) | 0
    K[found] = ((Math.cbrt(n) % 1) * 2 ** 32) | 0
    found += 1
  }
}

const W = new Int32Array(64)
const H = new Int32Array(8)

// `text` has to be plain ASCII.
export function firstWord(text) {
  const size = text.length
  const blocks = ((size + 8) >> 6) + 1
  H.set(START)

  for (let block = 0; block < blocks; block += 1) {
    W.fill(0, 0, 16)
    for (let i = 0; i < 64; i += 1) {
      const at = block * 64 + i
      const byte = at < size ? text.charCodeAt(at) : at === size ? 0x80 : 0
      W[i >> 2] |= byte << (24 - (i & 3) * 8)
    }
    if (block === blocks - 1) W[15] = size * 8

    for (let i = 16; i < 64; i += 1) {
      const x = W[i - 15]
      const y = W[i - 2]
      const s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3)
      const s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10)
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0
    }

    let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7]
    for (let i = 0; i < 64; i += 1) {
      const s1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))
      const s0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))
      const t1 = (h + s1 + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0
      const t2 = (s0 + ((a & b) ^ (a & c) ^ (b & c))) | 0
      h = g; g = f; f = e; e = (d + t1) | 0
      d = c; c = b; b = a; a = (t1 + t2) | 0
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h
  }
  return H[0] >>> 0
}
