import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Tip } from '@/components/ui/menu'
import { useAuth } from '@/lib/auth/auth'
import { can } from '@/lib/auth/permissions'
import { cn } from '@/lib/utils'
import { navGroups } from './nav'
import { useScopedHref } from './useScopedHref'

export function Brand({ collapsed }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-[13px] font-bold text-primary-foreground">X</div>
      {!collapsed && (
        <div className="leading-tight">
          <div className="text-sm font-semibold">XYZZ</div>
          <div className="text-[11px] text-muted-foreground">Restaurant admin</div>
        </div>
      )}
    </div>
  )
}

export function SidebarNav({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const { staff } = useAuth()
  const scoped = useScopedHref()
  const role = staff?.user.role

  return (
    <nav aria-label="Main" className="flex-1 overflow-y-auto px-2 py-3">
      {navGroups.map((group) => {
        const items = group.items.filter((item) => can(role, item.capability))
        if (!items.length) return null
        return (
          <div key={group.label} className="mb-4">
            {!collapsed && <div className="px-2.5 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/80">{group.label}</div>}
            {collapsed && <div className="mx-auto mb-1.5 h-px w-6 bg-border" aria-hidden />}
            <ul className="grid gap-0.5">
              {items.map((item) => {
                const link = (
                  <NavLink
                    to={scoped(item.to)}
                    end={item.to === '/staff'}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'relative flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13.5px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
                        collapsed && 'justify-center px-0',
                        isActive && 'bg-primary-subtle font-medium text-primary hover:bg-primary-subtle hover:text-primary',
                      )
                    }
                  >
                    <item.icon className="size-4 shrink-0" aria-hidden />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                    {item.live && !collapsed && <span className="ml-auto size-1.5 rounded-full bg-success" aria-label="Live" />}
                  </NavLink>
                )
                return <li key={item.to}>{collapsed ? <Tip content={item.label} side="right">{link}</Tip> : link}</li>
              })}
            </ul>
          </div>
        )
      })}
    </nav>
  )
}

export function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  return (
    <aside
      className={cn(
        'sticky top-0 hidden h-screen shrink-0 flex-col border-r bg-sidebar transition-[width] duration-200 lg:flex',
        collapsed ? 'w-16' : 'w-64',
      )}
    >
      <div className={cn('flex h-14 items-center border-b px-4', collapsed && 'justify-center px-0')}>
        <Brand collapsed={collapsed} />
      </div>
      <SidebarNav collapsed={collapsed} />
      <div className={cn('border-t p-2', collapsed && 'flex justify-center')}>
        <Tip content={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} side="right">
          <Button variant="ghost" size={collapsed ? 'icon-sm' : 'sm'} onClick={onToggle} className={cn(!collapsed && 'w-full justify-start text-muted-foreground')} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            {collapsed ? <PanelLeftOpen /> : <><PanelLeftClose /> Collapse</>}
          </Button>
        </Tip>
      </div>
    </aside>
  )
}
