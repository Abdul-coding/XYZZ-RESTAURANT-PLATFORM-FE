import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  adminCancelOrder, closeVisit, getAdminSessionBill, listOpenVisits, refundAdminOrder, type RefundOrderBody, cancelAdminBill, createBranch, createCategory, createMenuItem, createOffer, createStaffUser, createTable, createTaxConfiguration, getAdminComplaint, getAdminCustomer, getAdminOrder, getAdminOverview, getAdminStaffUser, getBranch, getHealth, issueTemporaryPassword, listAdminBills, listAdminComplaints, listAdminCustomers, listAdminOrders, listAdminPayments, listAdminRatings, listAdminRefunds, listAdminTips, listAuditLogs, listBranchWaiters, listOffers, listSalesByItem, listTaxConfigurations, myBranches, reassignAdminBill, setCustomerBlocked, setStaffActive, setWaiterStatus, softDeleteCustomer, updateAdminComplaint, updateAdminCustomer, updateBranch,
  deleteMenuItem, getAdminMenu, getMenuItem, getTable, kitchenOrders, listBranches, listStaff, listTables, setMenuItemAvailability, tableQrPng, updateMenuItem,
  getCustomerInsightsReport, getFeedbackReport, getPaymentsReport, getRefundsReport, getSalesSummaryReport,
  getServiceTimesReport, getStaffPerformanceReport, type ReportQuery,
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

export function useUpdateBranch() {
  const token = useAccessToken()
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: {
      id: string
      name?: string
      address?: string | null
      latitude?: number | null
      longitude?: number | null
      isActive?: boolean
    }) => updateBranch(token, id, body),
    onSuccess: (branch) => {
      void client.invalidateQueries({ queryKey: keys.branches })
      void client.invalidateQueries({ queryKey: keys.branch(branch.id) })
      void client.invalidateQueries({ queryKey: ['my-branches'] })
    },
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

/** Refund an order, then refresh every view that shows refunded money. */
export function useRefundOrder() {
  const token = useAccessToken()
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string } & RefundOrderBody) => refundAdminOrder(token, id, body),
    onSuccess: (_data, variables) => {
      void client.invalidateQueries({ queryKey: ['admin-order', variables.id] })
      for (const key of ['admin-orders', 'admin-refunds', 'admin-payments', 'admin-report', 'admin-overview', 'session-bill', 'open-visits']) {
        void client.invalidateQueries({ queryKey: [key] })
      }
    },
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

export function useAdminOverview(query: {
  branchId: string | null
  from: string
  to: string
  enabled?: boolean
}) {
  const token = useAccessToken()
  return useQuery({
    queryKey: ['admin-overview', query] as const,
    queryFn: () => getAdminOverview(token, {
      branchId: query.branchId ?? undefined,
      from: query.from,
      to: query.to,
    }),
    enabled: Boolean(token) && query.enabled !== false,
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  })
}

export function useSalesByItem(query: {
  branchId: string | null
  from: string
  to: string
  limit?: number
  enabled?: boolean
}) {
  const token = useAccessToken()
  return useQuery({
    queryKey: ['sales-by-item', query] as const,
    queryFn: () => listSalesByItem(token, {
      branchId: query.branchId ?? undefined,
      from: query.from,
      to: query.to,
      limit: query.limit ?? 5,
    }),
    enabled: Boolean(token) && query.enabled !== false,
    placeholderData: keepPreviousData,
  })
}

export function useAdminBills(query: {
  branchId: string | null
  status?: string
  page?: number
  size?: number
  enabled?: boolean
}) {
  const token = useAccessToken()
  return useQuery({
    queryKey: ['admin-bills', query] as const,
    queryFn: () => listAdminBills(token, {
      branchId: query.branchId ?? undefined,
      status: query.status,
      page: query.page ?? 1,
      size: query.size ?? 5,
    }),
    enabled: Boolean(token) && query.enabled !== false,
    placeholderData: keepPreviousData,
    refetchInterval: 15_000,
  })
}

export function useAdminComplaints(query: {
  branchId: string | null
  status?: string
  page?: number
  size?: number
  enabled?: boolean
}) {
  const token = useAccessToken()
  return useQuery({
    queryKey: ['admin-complaints', query] as const,
    queryFn: () => listAdminComplaints(token, {
      branchId: query.branchId ?? undefined,
      status: query.status,
      page: query.page ?? 1,
      size: query.size ?? 5,
    }),
    enabled: Boolean(token) && query.enabled !== false,
    placeholderData: keepPreviousData,
  })
}

export function useAdminRefunds(query: {
  branchId: string | null
  from?: string
  to?: string
  page?: number
  size?: number
  enabled?: boolean
}) {
  const token = useAccessToken()
  return useQuery({
    queryKey: ['admin-refunds', query] as const,
    queryFn: () => listAdminRefunds(token, {
      branchId: query.branchId ?? undefined,
      from: query.from,
      to: query.to,
      page: query.page ?? 1,
      size: query.size ?? 5,
    }),
    enabled: Boolean(token) && query.enabled !== false,
    placeholderData: keepPreviousData,
  })
}

export function useAdminRatings(query: {
  branchId: string | null
  from?: string
  to?: string
  rating?: number
  page?: number
  size?: number
  enabled?: boolean
}) {
  const token = useAccessToken()
  return useQuery({
    queryKey: ['admin-ratings', query] as const,
    queryFn: () => listAdminRatings(token, {
      branchId: query.branchId ?? undefined,
      from: query.from,
      to: query.to,
      rating: query.rating,
      page: query.page ?? 1,
      size: query.size ?? 25,
    }),
    enabled: Boolean(token) && query.enabled !== false,
    placeholderData: keepPreviousData,
  })
}

export function useAdminPayments(query: {
  branchId: string | null
  from?: string
  to?: string
  status?: string
  method?: string
  provider?: string
  page?: number
  size?: number
  enabled?: boolean
}) {
  const token = useAccessToken()
  return useQuery({
    queryKey: ['admin-payments', query] as const,
    queryFn: () => listAdminPayments(token, {
      branchId: query.branchId ?? undefined,
      from: query.from,
      to: query.to,
      status: query.status,
      method: query.method,
      provider: query.provider,
      page: query.page ?? 1,
      size: query.size ?? 25,
    }),
    enabled: Boolean(token) && query.enabled !== false,
    placeholderData: keepPreviousData,
  })
}

export function useAdminTips(query: {
  branchId: string | null
  from?: string
  to?: string
  waiterId?: string
  page?: number
  size?: number
  enabled?: boolean
}) {
  const token = useAccessToken()
  return useQuery({
    queryKey: ['admin-tips', query] as const,
    queryFn: () => listAdminTips(token, {
      branchId: query.branchId ?? undefined,
      from: query.from,
      to: query.to,
      waiterId: query.waiterId,
      page: query.page ?? 1,
      size: query.size ?? 25,
    }),
    enabled: Boolean(token) && query.enabled !== false,
    placeholderData: keepPreviousData,
  })
}

export function useAdminComplaint(id: string | undefined) {
  const token = useAccessToken()
  return useQuery({
    queryKey: ['admin-complaint', id] as const,
    queryFn: () => getAdminComplaint(token, id!),
    enabled: Boolean(token && id),
  })
}

export function useUpdateComplaint() {
  const token = useAccessToken()
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => updateAdminComplaint(token, id, { status }),
    onSuccess: (data) => {
      void client.invalidateQueries({ queryKey: ['admin-complaints'] })
      void client.invalidateQueries({ queryKey: ['admin-complaint', data.id] })
      void client.invalidateQueries({ queryKey: ['admin-overview'] })
    },
  })
}

export function useTaxConfigurations(branchId: string | null) {
  const token = useAccessToken()
  return useQuery({
    queryKey: ['tax-configurations', branchId ?? 'all'] as const,
    queryFn: () => listTaxConfigurations(token, { branchId: branchId ?? undefined }),
    enabled: Boolean(token),
  })
}

export function useCreateTaxConfiguration() {
  const token = useAccessToken()
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: {
      name: string
      percentage: number
      branchId?: string
      validFrom?: string
      validUntil?: string
      isActive?: boolean
    }) => createTaxConfiguration(token, body),
    onSuccess: () => client.invalidateQueries({ queryKey: ['tax-configurations'] }),
  })
}

export function useOffers(branchId: string | null) {
  const token = useAccessToken()
  return useQuery({
    queryKey: ['offers', branchId ?? 'all'] as const,
    queryFn: () => listOffers(token, { branchId: branchId ?? undefined }),
    enabled: Boolean(token),
  })
}

export function useCreateOffer() {
  const token = useAccessToken()
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: {
      branchId: string
      title: string
      description?: string
      discountPercentage: number
      validFrom: string
      validTo: string
      isActive?: boolean
    }) => createOffer(token, body),
    onSuccess: () => client.invalidateQueries({ queryKey: ['offers'] }),
  })
}

export function useAuditLogs(query: {
  branchId: string | null
  actorId?: string
  action?: string
  resourceType?: string
  from?: string
  to?: string
  page?: number
  size?: number
  enabled?: boolean
}) {
  const token = useAccessToken()
  return useQuery({
    queryKey: ['audit-logs', query] as const,
    queryFn: () => listAuditLogs(token, {
      branchId: query.branchId ?? undefined,
      actorId: query.actorId,
      action: query.action,
      resourceType: query.resourceType,
      from: query.from,
      to: query.to,
      page: query.page ?? 1,
      size: query.size ?? 25,
    }),
    enabled: Boolean(token) && query.enabled !== false,
    placeholderData: keepPreviousData,
  })
}

export function useAdminOrder(id: string | undefined) {
  const token = useAccessToken()
  return useQuery({
    queryKey: ['admin-order', id] as const,
    queryFn: () => getAdminOrder(token, id!),
    enabled: Boolean(token && id),
  })
}

export function useAdminCustomerDetail(id: string | undefined) {
  const token = useAccessToken()
  return useQuery({
    queryKey: ['admin-customer', id] as const,
    queryFn: () => getAdminCustomer(token, id!),
    enabled: Boolean(token && id),
  })
}

export function useUpdateCustomer() {
  const token = useAccessToken()
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; name?: string; phone: string; email: string }) =>
      updateAdminCustomer(token, id, body),
    onSuccess: (data) => {
      void client.invalidateQueries({ queryKey: ['admin-customers'] })
      void client.invalidateQueries({ queryKey: ['admin-customer', data.id] })
    },
  })
}

export function useAdminStaffUser(id: string | undefined) {
  const token = useAccessToken()
  return useQuery({
    queryKey: ['admin-staff-user', id] as const,
    queryFn: () => getAdminStaffUser(token, id!),
    enabled: Boolean(token && id),
  })
}

export function useOpenVisits(branchId: string, tableId: string) {
  const token = useAccessToken()
  return useQuery({
    queryKey: ['open-visits', branchId, tableId] as const,
    queryFn: () => listOpenVisits(token, { branchId, tableId }),
    enabled: Boolean(token),
    refetchInterval: 10_000,
  })
}

export function useCloseVisit() {
  const token = useAccessToken()
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => closeVisit(token, id),
    onSuccess: () => {
      for (const key of ['open-visits', 'tables', 'kitchen', 'waiters', 'session-bill', 'admin-orders', 'admin-order']) {
        void client.invalidateQueries({ queryKey: [key] })
      }
    },
  })
}

export function useSessionBill(id: string | undefined) {
  const token = useAccessToken()
  return useQuery({
    queryKey: ['session-bill', id] as const,
    queryFn: () => getAdminSessionBill(token, id!),
    enabled: Boolean(token && id),
  })
}

export function useCancelAdminBill() {
  const token = useAccessToken()
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => cancelAdminBill(token, id),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['admin-bills'] })
      void client.invalidateQueries({ queryKey: ['waiters'] })
    },
  })
}

export function useReassignAdminBill() {
  const token = useAccessToken()
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, waiterId }: { id: string; waiterId: string }) => reassignAdminBill(token, id, waiterId),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['admin-bills'] })
      void client.invalidateQueries({ queryKey: ['waiters'] })
    },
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

/** Orders that reached a final status in the last `minutes`, for the Live board's Completed / Cancelled columns. */
export function useRecentOrdersByStatus(status: 'COMPLETED' | 'CANCELLED', branchIds: string[], minutes = 30) {
  const token = useAccessToken()
  return useQueries({
    queries: branchIds.map((branchId) => ({
      queryKey: ['admin-orders', 'recent', status, branchId, minutes] as const,
      queryFn: async () => {
        // Placed in the last day, finished in the last `minutes` (an order can take longer than the window to finish).
        const since = Date.now() - minutes * 60_000
        const from = new Date(Date.now() - 24 * 60 * 60_000).toISOString()
        const page = await listAdminOrders(token, { branchId, status, from, size: 100 })
        return page.items.filter((order) => {
          const finishedAt = order.completedAt ?? order.cancelledAt ?? order.createdAt
          return new Date(finishedAt).getTime() >= since
        })
      },
      enabled: Boolean(token),
      refetchInterval: 10_000,
    })),
    combine,
  })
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

export function useDeleteMenuItem(branchId: string) {
  const token = useAccessToken()
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteMenuItem(token, id),
    onSuccess: (_result, id) => {
      client.setQueryData<import('@/api/types').MenuCategory[]>(keys.menu(branchId), (current) =>
        current?.map((category) => ({ ...category, items: category.items.filter((item) => item.id !== id) })),
      )
      client.removeQueries({ queryKey: keys.menuItem(id) })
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

const reportFetchers = {
  'sales-summary': getSalesSummaryReport,
  payments: getPaymentsReport,
  refunds: getRefundsReport,
  'service-times': getServiceTimesReport,
  'staff-performance': getStaffPerformanceReport,
  customers: getCustomerInsightsReport,
  feedback: getFeedbackReport,
} as const

export type ReportKey = keyof typeof reportFetchers
type ReportData<K extends ReportKey> = Awaited<ReturnType<(typeof reportFetchers)[K]>>

/** One of the admin report builders, scoped to a branch (or all branches) and a date range. */
export function useAdminReport<K extends ReportKey>(
  report: K,
  query: Omit<ReportQuery, 'branchId'> & { branchId: string | null; enabled?: boolean },
) {
  const token = useAccessToken()
  const { enabled, branchId, ...rest } = query
  return useQuery({
    queryKey: ['admin-report', report, branchId ?? 'all', rest] as const,
    queryFn: () => (reportFetchers[report] as (accessToken: string, q: ReportQuery) => Promise<ReportData<K>>)(
      token,
      { ...rest, branchId: branchId ?? undefined },
    ),
    enabled: Boolean(token) && enabled !== false,
    placeholderData: keepPreviousData,
  })
}
