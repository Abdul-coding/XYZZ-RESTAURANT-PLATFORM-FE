import { Building2, Check, ChevronsUpDown, Globe2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/menu'
import { ALL_BRANCHES, useBranchScope } from '@/lib/branch'

export function BranchSwitcher() {
  const { branches, branch, isAll, canSelectAll, setBranch, loading } = useBranchScope()
  const label = isAll ? 'All branches' : branch?.name ?? (loading ? 'Loading…' : 'No branch')

  // Only Admin picks a branch; everyone else is fixed to their one assigned branch (master design §6.9).
  if (!canSelectAll) {
    return (
      <div className="inline-flex h-8 max-w-56 items-center gap-2 rounded-md border border-border bg-card px-2.5 text-[13px] font-medium shadow-sm" aria-label={`Branch: ${label}`}>
        <Building2 className="size-4 shrink-0" />
        <span className="truncate">{label}</span>
      </div>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary" size="sm" className="max-w-56 justify-between gap-2" aria-label={`Branch: ${label}`}>
          {isAll ? <Globe2 /> : <Building2 />}
          <span className="truncate">{label}</span>
          <ChevronsUpDown className="opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>Branch scope</DropdownMenuLabel>
        {canSelectAll && (
          <>
            <DropdownMenuItem onSelect={() => setBranch(ALL_BRANCHES)}>
              <Globe2 />
              <span className="flex-1">All branches</span>
              {isAll && <Check className="!text-primary" />}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        {branches.map((item) => (
          <DropdownMenuItem key={item.id} onSelect={() => setBranch(item.id)}>
            <Building2 />
            <div className="min-w-0 flex-1">
              <div className="truncate">{item.name}</div>
              <div className="font-mono text-[11px] text-muted-foreground">{item.code}</div>
            </div>
            {!isAll && branch?.id === item.id && <Check className="!text-primary" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
