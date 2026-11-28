import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  adminCancelOrder, createBranch, createCategory, createMenuItem, createStaffUser, createTable, getBranch, getHealth, issueTemporaryPassword, listAdminCustomers, listAdminOrders, listBranchWaiters, myBranches, setCustomerBlocked, setStaffActive, setWaiterStatus, softDeleteCustomer,
  getAdminMenu, getMenuItem, getTable, kitchenOrders, listBranches, listStaff, listTables, setMenuItemAvailability, tableQrPng, updateMenuItem,
} from '@/api/restaurant'
import { useAccessToken } from '@/lib/auth/auth'

export const keys = {
  health: ['health'] as const,
  branches: ['branches'] as const,
  branch: (id: string) => ['branches', id] as const,
  tables: (branchId: string) => ['tables', branchId] as const,
  table: (id: string) => ['table', id] as const,
  qr: (id: string) => ['qr', id] as const,
  menu: (branchId: string) => ['menu', branchId] as const,
  menuItem: (id: string) => ['menu-item', id] as const,
  kitchen: (branchId: string) => ['kitchen', branchId] as const,
  staff: (scope: { branchId: string | null; role: string; status: string }) =>
    ['staff', scope.branchId ?? 'all', scope.role, scope.status] as const,
  waiters: (branchId: string) => ['waiters', branchId] as const,
}

export function useHealth() {
  return useQuery({ queryKey: keys.health, queryFn: getHealth, refetchInterval: 30_000, retry: false })
}

export function useBranches(enabled = true) {
  return useQuery({ queryKey: keys.branches, queryFn: listBranches, staleTime: 5 * 60_000, enabled })
}

export function useMyBranches(enabled: boolean) {
  const token = useAccessToken()
  return useQuery({
    queryKey: ['my-branches'] as const,
    queryFn: () => myBranches(token),
    enabled: enabled && Boolean(token),
    staleTime: 5 * 60_000,
  })
}

export function useBranch(id: string | undefined) {
  return useQuery({ queryKey: keys.branch(id ?? ''), queryFn: () => getBranch(id!), enabled: Boolean(id) })
}

export function useTables(branchId: string | null) {
  const token = useAccessToken()
  return useQuery({
    queryKey: keys.tables(branchId ?? ''),
    queryFn: () => listTables(token, branchId!),
    enabled: Boolean(branchId && token),
  })
}

export function useTable(id: string | undefined) {
  const token = useAccessToken()
  return useQuery({ queryKey: keys.table(id ?? ''), queryFn: () => getTable(token, id!), enabled: Boolean(id && token) })
}

export function useTableQr(id: string | undefined) {
  const token = useAccessToken()
  return useQuery({
    queryKey: keys.qr(id ?? ''),
    queryFn: () => tableQrPng(token, id!),
    enabled: Boolean(id && token),
    staleTime: Infinity,
  })
}

export function useMenu(branchId: string | null) {
  const token = useAccessToken()
  return useQuery({
    queryKey: keys.menu(branchId ?? ''),
    queryFn: () => getAdminMenu(token, branchId!),
    enabled: Boolean(branchId && token),
  })
}

export function useMenuItem(id: string | undefined) {
  return useQuery({ queryKey: keys.menuItem(id ?? ''), queryFn: () => getMenuItem(id!), enabled: Boolean(id) })
}

export function useAdminCancelOrder() {
  const token = useAccessToken()
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reason, note }: { id: string; reason: string; note?: string }) => adminCancelOrder(token, id, { reason, note }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['kitchen'] }),
  })
}

export function useAdminOrders(query: {
  branchId: string | null
  from?: string
  to?: string
  status?: string
  page: number
  size: number
  refunded?: boolean
  hasComplaint?: boolean
  enabled?: boolean
}) {
  const token = useAccessToken()
  return useQuery({
    queryKey: ['admin-orders', query] as const,
    queryFn: () => listAdminOrders(token, {
      branchId: query.branchId ?? undefined,
      from: query.from,
      to: query.to,
      status: query.status,
      page: query.page,
      size: query.size,
      refunded: query.refunded,
      hasComplaint: query.hasComplaint,
    }),
    enabled: Boolean(token) && query.enabled !== false,
    placeholderData: keepPreviousData,
  })
}

export function useAdminCustomers(query: {
  branchId: string | null
  search?: string
  page: number
  size: number
  enabled?: boolean
}) {
  const token = useAccessToken()
  return useQuery({
    queryKey: ['admin-customers', query] as const,
    queryFn: () => listAdminCustomers(token, {
      branchId: query.branchId ?? undefined,
      search: query.search,
      page: query.page,
      size: query.size,
    }),
    enabled: Boolean(token) && query.enabled !== false,
    placeholderData: keepPreviousData,
  })
}

export function useSetCustomerBlocked() {
  const token = useAccessToken()
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, blocked }: { id: string; blocked: boolean }) => setCustomerBlocked(token, id, blocked),
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin-customers'] }),
  })
}

export function useSoftDeleteCustomer() {
  const token = useAccessToken()
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => softDeleteCustomer(token, id),
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin-customers'] }),
  })
}

export function useKitchenOrders(branchId: string | null) {
  const token = useAccessToken()
  return useQuery({
    queryKey: keys.kitchen(branchId ?? ''),
    queryFn: () => kitchenOrders(token, branchId!),
    enabled: Boolean(branchId && token),
    refetchInterval: 10_000,
    placeholderData: keepPreviousData,
  })
}

function combine<T>(results: { data?: T[]; isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown }[]) {
  return {
    data: results.flatMap((result) => result.data ?? []),
    isLoading: results.some((result) => result.isLoading),
    isError: results.length > 0 && results.every((result) => result.isError),
    error: results.find((result) => result.error)?.error,
    refetch: () => results.forEach((result) => void result.refetch()),
  }
}

/** Active kitchen orders across several branches (used for the All-branches scope). */
export function useKitchenOrdersAcross(branchIds: string[]) {
  const token = useAccessToken()
  return useQueries({
    queries: branchIds.map((branchId) => ({
      queryKey: keys.kitchen(branchId),
      queryFn: () => kitchenOrders(token, branchId),
      enabled: Boolean(token),
      refetchInterval: 10_000,
    })),
    combine,
  })
}

export function useTablesAcross(branchIds: string[]) {
  const token = useAccessToken()
  return useQueries({
    queries: branchIds.map((branchId) => ({
      queryKey: keys.tables(branchId),
      queryFn: () => listTables(token, branchId),
      enabled: Boolean(token),
    })),
    combine,
  })
}

export function useCreateBranch() {
  const token = useAccessToken()
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: Parameters<typeof createBranch>[1]) => createBranch(token, body),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.branches }),
  })
}

export function useCreateTable() {
  const token = useAccessToken()
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: Parameters<typeof createTable>[1]) => createTable(token, body),
    onSuccess: (_table, body) => client.invalidateQueries({ queryKey: keys.tables(body.branchId) }),
  })
}

export function useCreateCategory() {
  const token = useAccessToken()
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: Parameters<typeof createCategory>[1]) => createCategory(token, body),
    onSuccess: (_category, body) => client.invalidateQueries({ queryKey: keys.menu(body.branchId) }),
  })
}

export function useCreateMenuItem() {
  const token = useAccessToken()
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: Parameters<typeof createMenuItem>[1]) => createMenuItem(token, body),
    onSuccess: (_item, body) => client.invalidateQueries({ queryKey: keys.menu(body.branchId) }),
  })
}

export function useUpdateMenuItem(branchId: string) {
  const token = useAccessToken()
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Parameters<typeof updateMenuItem>[2] }) => updateMenuItem(token, id, body),
    onSuccess: (item) => {
      client.setQueryData(keys.menuItem(item.id), item)
      void client.invalidateQueries({ queryKey: keys.menu(branchId) })
    },
  })
}

export function useSetMenuItemAvailability(branchId: string) {
  const token = useAccessToken()
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, isAvailable }: { id: string; isAvailable: boolean }) => setMenuItemAvailability(token, id, isAvailable),
    onMutate: async ({ id, isAvailable }) => {
      await client.cancelQueries({ queryKey: keys.menu(branchId) })
      const previous = client.getQueryData<import('@/api/types').MenuCategory[]>(keys.menu(branchId))
      client.setQueryData<import('@/api/types').MenuCategory[]>(keys.menu(branchId), (current) =>
        current?.map((category) => ({
          ...category,
          items: category.items.map((item) => item.id === id ? { ...item, isAvailable } : item),
        })),
      )
      return { previous }
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) client.setQueryData(keys.menu(branchId), context.previous)
    },
    onSettled: () => client.invalidateQueries({ queryKey: keys.menu(branchId) }),
  })
}

export function useBranchWaiters(branchId: string | null) {
  const token = useAccessToken()
  return useQuery({
    queryKey: keys.waiters(branchId ?? ''),
    queryFn: () => listBranchWaiters(token, branchId!),
    enabled: Boolean(branchId && token),
    refetchInterval: 15_000,
  })
}

export function useSetWaiterStatus() {
  const token = useAccessToken()
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, waiterStatus }: { id: string; waiterStatus: 'IDLE' | 'OFFLINE' }) => setWaiterStatus(token, id, waiterStatus),
    onSuccess: () => client.invalidateQueries({ queryKey: ['waiters'] }),
  })
}

export function useStaffList(scope: { branchId: string | null; role: string; status: string }) {
  const token = useAccessToken()
  return useQuery({
    queryKey: keys.staff(scope),
    queryFn: () => listStaff(token, {
      branchId: scope.branchId ?? undefined,
      role: scope.role || undefined,
      status: scope.status || undefined,
    }),
    enabled: Boolean(token),
  })
}

export function useSetStaffActive() {
  const token = useAccessToken()
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => setStaffActive(token, id, isActive),
    onSuccess: () => client.invalidateQueries({ queryKey: ['staff'] }),
  })
}

export function useIssueTemporaryPassword() {
  const token = useAccessToken()
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => issueTemporaryPassword(token, id),
    onSuccess: () => client.invalidateQueries({ queryKey: ['staff'] }),
  })
}

export function useCreateStaff() {
  const token = useAccessToken()
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: Parameters<typeof createStaffUser>[1]) => createStaffUser(token, body),
    onSuccess: () => client.invalidateQueries({ queryKey: ['staff'] }),
  })
}
