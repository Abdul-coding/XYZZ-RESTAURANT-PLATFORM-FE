import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/lib/auth/auth'
import { can, canUseDashboard, type Capability } from '@/lib/auth/permissions'
import { ForbiddenPage, WrongAppPage } from '@/features/admin/pages/system/StatusPages'

export function RequireDashboard({ children }: { children: ReactNode }) {
  const { staff } = useAuth()
  const location = useLocation()
  if (!staff) {
    const next = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?next=${next}`} replace />
  }
  if (!canUseDashboard(staff.user.role)) return <WrongAppPage />
  return <>{children}</>
}

export function RequireCapability({ capability, children }: { capability: Capability; children: ReactNode }) {
  const { staff } = useAuth()
  if (!can(staff?.user.role, capability)) return <ForbiddenPage />
  return <>{children}</>
}
