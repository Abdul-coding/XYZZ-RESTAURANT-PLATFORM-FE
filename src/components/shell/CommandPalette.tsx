import { Command } from 'cmdk'
import { Building2, Moon, Plus, QrCode, Sun, UserPlus, UtensilsCrossed, type LucideIcon } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { useAuth } from '@/lib/auth/auth'
import { can, type Capability } from '@/lib/auth/permissions'
import { useBranchScope } from '@/lib/branch'
import { useTheme } from '@/lib/theme'
import { navGroups } from './nav'
import { useScopedHref } from './useScopedHref'

type Action = { label: string; to: string; icon: LucideIcon; capability: Capability }

const actions: Action[] = [
  { label: 'New menu item', to: '/menu/items/new', icon: UtensilsCrossed, capability: 'menu' },
  { label: 'New category', to: '/menu/categories?create=1', icon: Plus, capability: 'menu' },
  { label: 'New table', to: '/setup/tables?create=1', icon: QrCode, capability: 'setup.tables' },
  { label: 'New staff member', to: '/staff?create=1', icon: UserPlus, capability: 'staff' },
  { label: 'New branch', to: '/setup/branches?create=1', icon: Building2, capability: 'setup.branches' },
]

const itemClass =
  'flex cursor-default select-none items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-foreground data-[selected=true]:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground'

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const navigate = useNavigate()
  const scoped = useScopedHref()
  const { staff } = useAuth()
  const { branches, setBranch } = useBranchScope()
  const { theme, setTheme } = useTheme()
  const role = staff?.user.role

  const go = (to: string) => {
    onOpenChange(false)
    navigate(scoped(to))
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl gap-0 overflow-hidden p-0" aria-describedby={undefined}>
        <DialogTitle className="sr-only">Command palette</DialogTitle>
        <Command loop className="flex flex-col">
          <Command.Input
            autoFocus
            placeholder="Search pages, actions, branches…"
            className="h-12 border-b bg-transparent px-4 text-sm outline-none placeholder:text-muted-foreground"
          />
          <Command.List className="max-h-[360px] overflow-y-auto p-2">
            <Command.Empty className="py-8 text-center text-sm text-muted-foreground">No results.</Command.Empty>
            <Command.Group heading="Quick actions" className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-muted-foreground">
              {actions.filter((action) => can(role, action.capability)).map((action) => (
                <Command.Item key={action.to} value={action.label} onSelect={() => go(action.to)} className={itemClass}>
                  <action.icon /> {action.label}
                </Command.Item>
              ))}
            </Command.Group>
            <Command.Group heading="Pages" className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-muted-foreground">
              {navGroups.flatMap((group) =>
                group.items.filter((item) => can(role, item.capability)).map((item) => (
                  <Command.Item key={item.to} value={`${group.label} ${item.label}`} onSelect={() => go(item.to)} className={itemClass}>
                    <item.icon />
                    <span className="flex-1">{item.label}</span>
                    <span className="text-xs text-muted-foreground">{group.label}</span>
                  </Command.Item>
                )),
              )}
            </Command.Group>
            {branches.length > 1 && (
              <Command.Group heading="Switch branch" className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-muted-foreground">
                {branches.map((branch) => (
                  <Command.Item key={branch.id} value={`branch ${branch.name} ${branch.code}`} onSelect={() => { setBranch(branch.id); onOpenChange(false) }} className={itemClass}>
                    <Building2 /> {branch.name}
                  </Command.Item>
                ))}
              </Command.Group>
            )}
            <Command.Group heading="Preferences" className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-muted-foreground">
              <Command.Item value="toggle theme dark light" onSelect={() => { setTheme(theme === 'dark' ? 'light' : 'dark'); onOpenChange(false) }} className={itemClass}>
                {theme === 'dark' ? <Sun /> : <Moon />} Toggle theme
              </Command.Item>
            </Command.Group>
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
