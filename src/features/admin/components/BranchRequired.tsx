import { Building2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/domain/States'
import { useBranchScope } from '@/lib/branch'

/** Renders children only when a single branch is selected. */
export function BranchRequired({ children, what = 'this page' }: { children: (branchId: string) => ReactNode; what?: string }) {
  const { branchId, branches, setBranch, loading } = useBranchScope()
  if (branchId) return <>{children(branchId)}</>
  if (loading) return null
  return (
    <div className="rounded-lg border bg-card">
      <EmptyState
        icon={Building2}
        title="Choose a branch"
        description={branches.length ? `${what.charAt(0).toUpperCase() + what.slice(1)} works one branch at a time. Pick a branch to continue.` : 'No branches exist yet. Create one in Restaurant setup.'}
        action={
          branches.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2">
              {branches.slice(0, 4).map((branch) => (
                <Button key={branch.id} variant="secondary" size="sm" onClick={() => setBranch(branch.id)}>{branch.name}</Button>
              ))}
            </div>
          )
        }
      />
    </div>
  )
}
