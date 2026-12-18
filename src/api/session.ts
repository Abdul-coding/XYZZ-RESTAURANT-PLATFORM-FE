import type { SavedVisit, StaffSession } from './types'

const VISIT_KEY = 'xyzz.visit'
const STAFF_KEY = 'xyzz.staff'

function readJson<T>(key: string): T | null {
  const raw = sessionStorage.getItem(key)
  if (!raw) return null
  try {
    return JSON.parse(raw) as T
  } catch {
    sessionStorage.removeItem(key)
    return null
  }
}

/** Used when the browser blocks storage: ordering still works until the page is reloaded. */
const memory = new Map<string, SavedVisit>()

/** The visit this browser opened at a table, if any. It lives in localStorage so a new scan resumes it. */
export function readVisit(qrToken: string): SavedVisit | null {
  const key = `${VISIT_KEY}.${qrToken}`
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null') as SavedVisit | null
    if (value && typeof value.sessionId === 'string' && typeof value.sessionToken === 'string') return value
  } catch {
    // Blocked or damaged storage falls through to this page's own copy.
  }
  return memory.get(key) ?? null
}

export function writeVisit(qrToken: string, value: SavedVisit) {
  const key = `${VISIT_KEY}.${qrToken}`
  memory.set(key, value)
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Kept in memory only.
  }
}

export function readStaffSession() {
  return readJson<StaffSession>(STAFF_KEY)
}

export function writeStaffSession(value: StaffSession) {
  sessionStorage.setItem(STAFF_KEY, JSON.stringify(value))
}

export function clearStaffSession() {
  sessionStorage.removeItem(STAFF_KEY)
}
