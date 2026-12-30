import { getPuzzle } from '../services/api'
import { firstWord } from './sha256'

// The server hands out a puzzle and only accepts a sign-in or sign-up that comes
// with its answer. A browser finds one in under a second, while people type.
// The other half is backend/accounts/robots.py.

const STILL_GOOD = 8 * 60 * 1000 // the server accepts an answer for 10 minutes
const AT_ONCE = 2000

let waiting = null

async function solve() {
  const { data } = await getPuzzle()
  const enough = 2 ** (32 - data.zeros)
  for (let number = 0; ; number += 1) {
    const answer = `${data.puzzle}:${number}`
    if (firstWord(answer) < enough) return answer
    // Lets the page keep up with typing.
    if (number % AT_ONCE === AT_ONCE - 1) await new Promise((go) => { setTimeout(go) })
  }
}

// Call this early, so the answer is there by the time it's needed.
export function startRobotCheck() {
  if (!waiting || Date.now() - waiting.since > STILL_GOOD) {
    const mine = { since: Date.now(), answer: solve() }
    // Forgotten if it fails, so the next try starts again.
    mine.answer.catch(() => { if (waiting === mine) waiting = null })
    waiting = mine
  }
  return waiting.answer
}

// Each answer works once.
export async function robotCheck() {
  try {
    return await startRobotCheck()
  } catch (error) {
    // A server from before this check doesn't know the address, and doesn't need an answer.
    if (error.response?.status === 404) return ''
    throw error
  } finally {
    waiting = null
  }
}
