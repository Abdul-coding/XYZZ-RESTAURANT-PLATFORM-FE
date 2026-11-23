import { Link, Navigate, Outlet, useLocation, useOutletContext } from 'react-router-dom'
import type { StaffRole } from '../../api/types'
import { useAuth } from '../../lib/auth/auth'
import type { StaffContext } from './staff-context'

const links: { to: string; label: string; roles: StaffRole[] }[] = [
  { to: '/ops/kitchen', label: 'Kitchen', roles: ['ADMIN', 'MANAGER', 'CHEF'] },
  { to: '/ops/service', label: 'Service', roles: ['WAITER'] },
]

export const opsHome: Record<StaffRole, string> = {
  ADMIN: '/dashboard',
  MANAGER: '/dashboard',
  CHEF: '/ops/kitchen',
  WAITER: '/ops/service',
}

export function StaffLayout() {
  const { staff, signOut } = useAuth()
  const location = useLocation()

  if (!staff) {
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />
  }
  if (location.pathname === '/ops' || location.pathname === '/ops/') {
    return <Navigate to={opsHome[staff.user.role]} replace />
  }

  return (
    <div className="legacy">
      <main>
        <p>XYZZ</p>
        <div className="row">
          <strong>{staff.user.firstName} · {staff.user.role}</strong>
          {(staff.user.role === 'ADMIN' || staff.user.role === 'MANAGER') && <Link to="/dashboard">Admin dashboard</Link>}
          {links.filter((link) => link.roles.includes(staff.user.role)).map((link) => (
            <Link key={link.to} to={link.to}>{link.label}</Link>
          ))}
          <button type="button" className="secondary" onClick={() => signOut()}>
            Sign out
          </button>
        </div>
        <Outlet context={{ staff } satisfies StaffContext} />
      </main>
    </div>
  )
}

export function useStaff() {
  return useOutletContext<StaffContext>()
}
