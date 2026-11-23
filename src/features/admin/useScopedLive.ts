import { useBranchScope } from '@/lib/branch'
import { useKitchenOrdersAcross, useTablesAcross } from './queries'

/** Live kitchen orders and tables for the current branch scope (one branch, or all for Admin). */
export function useScopedLive() {
  const { branchId, branches } = useBranchScope()
  const ids = branchId ? [branchId] : branches.map((branch) => branch.id)
  const orders = useKitchenOrdersAcross(ids)
  const tables = useTablesAcross(ids)
  return { orders, tables, branchIds: ids }
}
