import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { Suspense, useEffect, useRef, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Kbd, Skeleton } from '@/components/ui/controls'
import { useLocalStorage } from '@/lib/hooks'
import { BranchProvider } from '@/lib/branch'
import { CommandPalette } from './CommandPalette'
import { Brand, Sidebar, SidebarNav } from './Sidebar'
import { TopBar } from './TopBar'
import { useScopedHref } from './useScopedHref'

const goShortcuts: Record<string, string> = {
  d: '/dashboard',
  l: '/live/orders',
  o: '/orders',
  c: '/customers',
  m: '/menu/items',
}

function isTyping(target: EventTarget | null) {
  const element = target as HTMLElement | null
  return Boolean(element && (element.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(element.tagName)))
}

function useShortcuts(openPalette: () => void, openHelp: () => void) {
  const navigate = useNavigate()
  const scoped = useScopedHref()
  const pendingG = useRef<number | null>(null)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        openPalette()
        return
      }
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return
      if (event.key === '?') {
        openHelp()
        return
      }
      if (pendingG.current !== null) {
        const to = goShortcuts[event.key.toLowerCase()]
        window.clearTimeout(pendingG.current)
        pendingG.current = null
        if (to) navigate(scoped(to))
        return
      }
      if (event.key.toLowerCase() === 'g') {
        pendingG.current = window.setTimeout(() => { pendingG.current = null }, 1200)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate, openHelp, openPalette, scoped])
}

function ShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const rows: [string, string[]][] = [
    ['Open command palette', ['⌘', 'K']],
    ['Go to dashboard', ['G', 'D']],
    ['Go to live orders', ['G', 'L']],
    ['Go to orders', ['G', 'O']],
    ['Go to customers', ['G', 'C']],
    ['Go to menu items', ['G', 'M']],
    ['Show shortcuts', ['?']],
  ]
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>Press G, then a letter, to jump between pages.</DialogDescription>
        </DialogHeader>
        <ul className="grid gap-2">
          {rows.map(([label, keys]) => (
            <li key={label} className="flex items-center justify-between text-sm">
              <span>{label}</span>
              <span className="flex gap-1">{keys.map((key) => <Kbd key={key}>{key}</Kbd>)}</span>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}

function PageFallback() {
  return (
    <div className="grid gap-4">
      <Skeleton className="h-7 w-56" />
      <Skeleton className="h-4 w-96" />
      <Skeleton className="mt-4 h-64 w-full" />
    </div>
  )
}

function ShellFrame() {
  const [collapsed, setCollapsed] = useLocalStorage('xyzz.sidebar.collapsed', false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const location = useLocation()

  useShortcuts(() => setPaletteOpen(true), () => setHelpOpen(true))

  useEffect(() => {
    setDrawerOpen(false)
  }, [location.pathname])

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:shadow">
        Skip to content
      </a>
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />

      <DialogPrimitive.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40 lg:hidden" />
          <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r bg-sidebar shadow-xl lg:hidden" aria-describedby={undefined}>
            <DialogPrimitive.Title className="sr-only">Navigation</DialogPrimitive.Title>
            <div className="flex h-14 items-center justify-between border-b px-4">
              <Brand />
              <DialogPrimitive.Close className="rounded-sm p-1 text-muted-foreground hover:bg-muted" aria-label="Close navigation"><X className="size-4" /></DialogPrimitive.Close>
            </div>
            <SidebarNav onNavigate={() => setDrawerOpen(false)} />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onOpenPalette={() => setPaletteOpen(true)} onOpenDrawer={() => setDrawerOpen(true)} />
        <main id="main" className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 md:px-8">
          <Suspense fallback={<PageFallback />}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
      <ShortcutsDialog open={helpOpen} onOpenChange={setHelpOpen} />
    </div>
  )
}

export function AppShell() {
  return (
    <BranchProvider>
      <ShellFrame />
    </BranchProvider>
  )
}
