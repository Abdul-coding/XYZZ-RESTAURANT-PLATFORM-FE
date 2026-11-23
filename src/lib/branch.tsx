import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { Branch } from '@/api/types'
import { useBranches, useMyBranches } from '@/features/admin/queries'
import { useAuth } from '@/lib/auth/auth'
import { canSeeAllBranches } from '@/lib/auth/permissions'

const STORAGE_KEY = 'xyzz.branch'
export const ALL_BRANCHES = 'all'

type BranchValue = {
  branches: Branch[]
  loading: boolean
  /** Selected branch id, or null when an Admin views all branches. */
  branchId: string | null
  branch: Branch | undefined
  isAll: boolean
  canSelectAll: boolean
  setBranch: (id: string) => void
}

const BranchContext = createContext<BranchValue | null>(null)

export function BranchProvider({ children }: { children: ReactNode }) {
  const { staff } = useAuth()
  const isAdmin = staff?.user.role === 'ADMIN'
  const catalog = useBranches(isAdmin)
  const assigned = useMyBranches(Boolean(staff) && !isAdmin)
  const branches = (isAdmin ? catalog.data : assigned.data) ?? []
  const isLoading = isAdmin ? catalog.isLoading : Boolean(staff) && assigned.isLoading
  const [params, setParams] = useSearchParams()
  const canSelectAll = canSeeAllBranches(staff?.user.role)

  const requested = params.get('branch') ?? localStorage.getItem(STORAGE_KEY)
  const valid = requested === ALL_BRANCHES ? canSelectAll : branches.some((b) => b.id === requested)
  const selected = isLoading ? null : valid ? requested! : branches[0]?.id ?? null

  useEffect(() => {
    if (!selected || params.get('branch') === selected) return
    setParams((current) => {
      const next = new URLSearchParams(current)
      next.set('branch', selected)
      return next
    }, { replace: true })
  }, [params, selected, setParams])

  const setBranch = useCallback((id: string) => {
    localStorage.setItem(STORAGE_KEY, id)
    setParams((current) => {
      const next = new URLSearchParams(current)
      next.set('branch', id)
      next.delete('page')
      return next
    })
  }, [setParams])

  const value = useMemo<BranchValue>(() => {
    const isAll = selected === ALL_BRANCHES
    const branchId = isAll ? null : selected
    return {
      branches,
      loading: isLoading,
      branchId,
      branch: branches.find((b) => b.id === branchId),
      isAll,
      canSelectAll,
      setBranch,
    }
  }, [branches, canSelectAll, isLoading, selected, setBranch])

  return <BranchContext.Provider value={value}>{children}</BranchContext.Provider>
}

export function useBranchScope() {
  const value = useContext(BranchContext)
  if (!value) throw new Error('useBranchScope must be used inside BranchProvider')
  return value
}
