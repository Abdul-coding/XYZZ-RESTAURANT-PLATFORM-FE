import { ApiError } from '../../api/client'
import { getSession, openSession } from '../../api/restaurant'
import { readVisit, writeVisit } from '../../api/session'
import type { DiningCredentials, DiningSession } from '../../api/types'

export type TableVisit = { session: DiningSession; previous?: DiningCredentials }

const opening = new Map<string, Promise<TableVisit>>()

/**
 * Resumes this phone's own visit at the table, or opens a new one. Calls for the same QR share one
 * request, and a browser lock covers a second tab, so one guest never ends up with two visits.
 */
export function openTableVisit(qrToken: string, tableId: string): Promise<TableVisit> {
  const running = opening.get(qrToken)
  if (running) return running
  const start = () => resumeOrOpen(qrToken, tableId)
  const visit = (navigator.locks ? navigator.locks.request(`xyzz.visit.${qrToken}`, start) : start())
    .finally(() => opening.delete(qrToken)) as Promise<TableVisit>
  opening.set(qrToken, visit)
  return visit
}

async function resumeOrOpen(qrToken: string, tableId: string): Promise<TableVisit> {
  const saved = readVisit(qrToken)
  let previous = saved?.previous
  if (saved) {
    try {
      const session = await getSession(saved.sessionId, saved.sessionToken)
      if (session.status === 'ACTIVE') return { session, previous }
      // A visit closed without ordering has no bill worth going back to.
      if (Number(session.totalSpend) > 0) previous = { sessionId: saved.sessionId, sessionToken: saved.sessionToken }
    } catch (error) {
      // Expired or unknown: start again. Anything else (no network) must not create a second visit.
      if (!(error instanceof ApiError) || (error.status !== 401 && error.status !== 404)) throw error
    }
  }
  const session = await openSession(tableId)
  writeVisit(qrToken, { sessionId: session.id, sessionToken: session.sessionToken, previous })
  return { session, previous }
}
