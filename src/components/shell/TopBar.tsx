import { Bell, LogOut, Menu, Monitor, Moon, Search, Sun, UserCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/controls'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
  Popover, PopoverContent, PopoverTrigger, Tip,
} from '@/components/ui/menu'
import { StatusBadge } from '@/components/domain/StatusBadge'
import { useHealth } from '@/features/admin/queries'
import { useAuth } from '@/lib/auth/auth'
import { useOnline } from '@/lib/hooks'
import { useTheme, type Theme } from '@/lib/theme'
import { cn } from '@/lib/utils'
import { BranchSwitcher } from './BranchSwitcher'
import { useScopedHref } from './useScopedHref'

function ConnectionIndicator() {
  const online = useOnline()
  const health = useHealth()
  const state = !online ? 'offline' : health.isError ? 'degraded' : health.isSuccess ? 'live' : 'connecting'
  const copy = {
    live: { label: 'Live', tip: 'API reachable · polling every 10s', dot: 'bg-success' },
    connecting: { label: 'Connecting', tip: 'Checking the API…', dot: 'bg-warning animate-pulse' },
    degraded: { label: 'API unreachable', tip: 'Health check is failing. Data may be stale.', dot: 'bg-danger' },
    offline: { label: 'Offline', tip: 'Your browser is offline.', dot: 'bg-danger' },
  }[state]
  return (
    <Tip content={copy.tip}>
      <span className="hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs text-muted-foreground md:inline-flex" role="status">
        <span className={cn('size-1.5 rounded-full', copy.dot)} aria-hidden />
        {copy.label}
      </span>
    </Tip>
  )
}

function Notifications() {
  return (
    <Popover>
      <Tip content="Notifications">
        <PopoverTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Notifications"><Bell /></Button>
        </PopoverTrigger>
      </Tip>
      <PopoverContent>
        <div className="flex items-center justify-between border-b px-4 py-3">
          <span className="text-sm font-semibold">Notifications</span>
        </div>
        <div className="px-4 py-8 text-center">
          <p className="text-sm font-medium">No notifications</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Complaints and refund alerts will appear here once <code className="font-mono">GET /admin/stream</code> is available.
          </p>
        </div>
      </PopoverContent>
    </Popover>
  )
}

const themeIcon: Record<Theme, typeof Sun> = { light: Sun, dark: Moon, system: Monitor }

function ThemeMenu() {
  const { theme, setTheme } = useTheme()
  const Icon = themeIcon[theme]
  return (
    <DropdownMenu>
      <Tip content="Theme">
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Theme"><Icon /></Button>
        </DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent>
        {(['light', 'dark', 'system'] as Theme[]).map((option) => {
          const OptionIcon = themeIcon[option]
          return (
            <DropdownMenuItem key={option} onSelect={() => setTheme(option)} className={cn(theme === option && 'font-medium')}>
              <OptionIcon /> {option.charAt(0).toUpperCase() + option.slice(1)}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function AccountMenu() {
  const { staff, signOut } = useAuth()
  const scoped = useScopedHref()
  if (!staff) return null
  const initials = staff.user.firstName.slice(0, 2).toUpperCase()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="flex size-8 items-center justify-center rounded-full bg-primary-subtle text-xs font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40" aria-label="Account menu">
          {initials}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-60">
        <DropdownMenuLabel className="flex items-center justify-between gap-2 text-foreground">
          <span className="truncate text-sm">{staff.user.firstName}</span>
          <StatusBadge kind="role" value={staff.user.role} />
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to={scoped('/profile')}><UserCircle /> Profile</Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => signOut()}>
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function TopBar({ onOpenPalette, onOpenDrawer }: { onOpenPalette: () => void; onOpenDrawer: () => void }) {
  const isMac = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform)
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur md:px-5">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onOpenDrawer} aria-label="Open navigation"><Menu /></Button>
      <BranchSwitcher />
      <button
        type="button"
        onClick={onOpenPalette}
        className="ml-2 hidden h-8 w-72 items-center gap-2 rounded-md border bg-muted/50 px-2.5 text-[13px] text-muted-foreground transition-colors hover:bg-muted md:flex"
      >
        <Search className="size-4" aria-hidden />
        <span className="flex-1 text-left">Search or jump to…</span>
        <Kbd>{isMac ? '⌘' : 'Ctrl'}</Kbd><Kbd>K</Kbd>
      </button>
      <div className="ml-auto flex items-center gap-1">
        <Button variant="ghost" size="icon" className="md:hidden" onClick={onOpenPalette} aria-label="Search"><Search /></Button>
        <ConnectionIndicator />
        <Notifications />
        <ThemeMenu />
        <div className="ml-1"><AccountMenu /></div>
      </div>
    </header>
  )
}
