import type { DiningCredentials, StaffSession } from './types'

const DINING_KEY = 'xyzz.dining'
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

export function readDiningCredentials() {
  return readJson<DiningCredentials>(DINING_KEY)
}

export function writeDiningCredentials(value: DiningCredentials) {
  sessionStorage.setItem(DINING_KEY, JSON.stringify(value))
}

export function clearDiningCredentials() {
  sessionStorage.removeItem(DINING_KEY)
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
