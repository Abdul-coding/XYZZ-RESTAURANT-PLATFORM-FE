import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { clearStaffSession, readStaffSession, writeStaffSession } from '@/api/session'
import type { StaffSession } from '@/api/types'

export const UNAUTHORIZED_EVENT = 'xyzz:unauthorized'

type SignOutReason = 'expired' | 'signed-out'

type AuthValue = {
  staff: StaffSession | null
  signIn: (session: StaffSession) => void
  signOut: (reason?: SignOutReason) => void
}

const AuthContext = createContext<AuthValue | null>(null)
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('xyzz-auth')

export function AuthProvider({ children }: { children: ReactNode }) {
  const [staff, setStaff] = useState(() => readStaffSession())
  const navigate = useNavigate()
  const location = useLocation()

  const endSession = useCallback((reason: SignOutReason, broadcast: boolean) => {
    clearStaffSession()
    setStaff(null)
    if (broadcast) channel?.postMessage('signout')
    const params = new URLSearchParams({ reason })
    if (reason === 'expired') params.set('next', location.pathname + location.search)
    navigate(`/login?${params}`, { replace: true })
  }, [location.pathname, location.search, navigate])

  const signIn = useCallback((session: StaffSession) => {
    writeStaffSession(session)
    setStaff(session)
  }, [])

  const signOut = useCallback((reason: SignOutReason = 'signed-out') => endSession(reason, true), [endSession])

  useEffect(() => {
    const onUnauthorized = () => {
      if (readStaffSession()) endSession('expired', false)
    }
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
  }, [endSession])

  useEffect(() => {
    if (!channel) return
    const onMessage = (event: MessageEvent) => {
      if (event.data === 'signout' && readStaffSession()) endSession('signed-out', false)
    }
    channel.addEventListener('message', onMessage)
    return () => channel.removeEventListener('message', onMessage)
  }, [endSession])

  const value = useMemo(() => ({ staff, signIn, signOut }), [staff, signIn, signOut])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}

export function useAccessToken() {
  return useAuth().staff?.accessToken ?? ''
}
