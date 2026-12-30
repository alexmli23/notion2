// Notes that someone arrived from a password reset email. This has to run before Supabase
// starts, because Supabase reads the link and then clears it from the address bar.

const PATH = '/reset-password'
const KEY = 'resetting-password'

const link = new URLSearchParams(window.location.hash.slice(1))

if (link.get('type') === 'recovery') {
  try {
    sessionStorage.setItem(KEY, 'yes') // still true after a refresh
  } catch {
    // They'd need to open the link again after a refresh
  }
  // The email can fall back to another page if this one isn't on Supabase's allowed list
  if (window.location.pathname !== PATH) {
    window.history.replaceState(null, '', PATH + window.location.hash)
  }
}

let arrived = link.get('type') === 'recovery'

export function isResetting(): boolean {
  try {
    return arrived || sessionStorage.getItem(KEY) !== null
  } catch {
    return arrived
  }
}

export function doneResetting() {
  arrived = false
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Nothing was stored
  }
}
