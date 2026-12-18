import { LayoutGrid, LogOut } from 'lucide-react'
import { Link, Navigate, NavLink, Outlet, useLocation, useOutletContext } from 'react-router-dom'
import type { StaffRole } from '../../api/types'
import { Button } from '@/components/ui/button'
import { useAuth } from '../../lib/auth/auth'
import { cn } from '@/lib/utils'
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

const roleLabel: Record<StaffRole, string> = {
  ADMIN: 'Admin',
  MANAGER: 'Manager',
  CHEF: 'Chef',
  WAITER: 'Waiter',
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

  const role = staff.user.role
  // The kitchen display runs dark and full width so it reads from across the pass.
  const kitchen = location.pathname.startsWith('/ops/kitchen')
  const showDashboard = role === 'ADMIN' || role === 'MANAGER'
  const navLinks = links.filter((link) => link.roles.includes(role))

  return (
    <div className={cn(kitchen && 'dark', 'min-h-dvh bg-background text-foreground')}>
      <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
        <div className={cn('mx-auto flex h-14 items-center gap-3 px-4', kitchen ? 'sm:px-6' : 'max-w-2xl')}>
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-subtle text-sm font-semibold text-primary">
            {staff.user.firstName.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate text-sm font-semibold">{staff.user.firstName}</div>
            <div className="text-xs text-muted-foreground">{roleLabel[role]}</div>
          </div>
          {showDashboard && (
            <>
              {navLinks.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  className={({ isActive }) => cn(
                    'hidden h-9 items-center rounded-md px-3 text-sm font-medium sm:inline-flex',
                    isActive ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted',
                  )}
                >
                  {link.label}
                </NavLink>
              ))}
              <Button asChild variant="secondary" size="sm" className="h-10">
                <Link to="/dashboard"><LayoutGrid /> <span className="hidden sm:inline">Dashboard</span></Link>
              </Button>
            </>
          )}
          <Button variant="secondary" size="sm" className="h-10" onClick={() => signOut()} aria-label="Sign out">
            <LogOut /> <span className="hidden sm:inline">Sign out</span>
          </Button>
        </div>
      </header>
      <Outlet context={{ staff } satisfies StaffContext} />
    </div>
  )
}

export function useStaff() {
  return useOutletContext<StaffContext>()
}
