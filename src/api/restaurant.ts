import { api, apiBlob } from './client'
import type {
  Branch, CartItemInput, CartQuote, CustomerRecord, DiningSession, Health, LoginResult,
  AdminCustomerPage, AdminOrderPage, MenuCategory, MenuItem, Order, OrderItem, PaymentIntent, RestaurantTable, ScanResult, StaffMember, WaiterBoardEntry, WaiterStatus,
} from './types'

export const getHealth = () => api<Health>('/health')

export const login = (email: string, password: string) =>
  api<LoginResult>('/auth/login', { method: 'POST', body: { email, password } })

export const listBranches = () => api<Branch[]>('/branches')

export const myBranches = (accessToken: string) => api<Branch[]>('/admin/me/branches', { accessToken })

export const listAdminOrders = (
  accessToken: string,
  query: { branchId?: string; from?: string; to?: string; status?: string; page?: number; size?: number; refunded?: boolean; hasComplaint?: boolean },
) => {
  const params = new URLSearchParams()
  if (query.branchId) params.set('branchId', query.branchId)
  if (query.from) params.set('from', query.from)
  if (query.to) params.set('to', query.to)
  if (query.status) params.set('status', query.status)
  if (query.page) params.set('page', String(query.page))
  if (query.size) params.set('size', String(query.size))
  if (query.refunded) params.set('refunded', 'true')
  if (query.hasComplaint) params.set('hasComplaint', 'true')
  const search = params.toString()
  return api<AdminOrderPage>(`/admin/orders${search ? `?${search}` : ''}`, { accessToken })
}

export const listAdminCustomers = (
  accessToken: string,
  query: { branchId?: string; search?: string; page?: number; size?: number },
) => {
  const params = new URLSearchParams()
  if (query.branchId) params.set('branchId', query.branchId)
  if (query.search) params.set('search', query.search)
  if (query.page) params.set('page', String(query.page))
  if (query.size) params.set('size', String(query.size))
  const search = params.toString()
  return api<AdminCustomerPage>(`/admin/customers${search ? `?${search}` : ''}`, { accessToken })
}

export const setCustomerBlocked = (
  accessToken: string,
  id: string,
  blocked: boolean,
) => api<{
  id: string
  name: string | null
  phone: string | null
  email: string | null
  isBlocked: boolean
  blockedAt: string | null
  createdAt: string
}>(`/admin/customers/${id}/block`, { method: 'PATCH', accessToken, body: { blocked } })

export const softDeleteCustomer = (
  accessToken: string,
  id: string,
) => api<{ id: string; deletedAt: string }>(`/admin/customers/${id}`, { method: 'DELETE', accessToken })

export const getBranch = (id: string) => api<Branch>(`/branches/${id}`)

export const createBranch = (
  accessToken: string,
  body: { code: string; name: string; address?: string },
) => api<Branch>('/admin/branches', { method: 'POST', accessToken, body })

export const getTable = (accessToken: string, id: string) =>
  api<RestaurantTable>(`/tables/${id}`, { accessToken })

export const createTable = (
  accessToken: string,
  body: { branchId: string; tableNumber: number },
) => api<RestaurantTable>('/admin/tables', { method: 'POST', accessToken, body })

export const listTables = (accessToken: string, branchId: string) =>
  api<RestaurantTable[]>(`/admin/branches/${branchId}/tables`, { accessToken })

export const tableQrPng = (accessToken: string, id: string) =>
  apiBlob(`/admin/tables/${id}/qr.png`, accessToken)

export const scanTable = (qrToken: string) =>
  api<ScanResult>(`/table-session/${encodeURIComponent(qrToken)}`)

export const openSession = (tableId: string) =>
  api<DiningSession>('/dining-sessions', { method: 'POST', body: { tableId } })

export const getSession = (id: string, sessionToken: string) =>
  api<DiningSession>(`/dining-sessions/${id}`, { sessionToken })

export const closeSession = (id: string, sessionToken: string) =>
  api<DiningSession>(`/dining-sessions/${id}/close`, { method: 'PATCH', sessionToken })

export const listSessionOrders = (id: string, sessionToken: string) =>
  api<Order[]>(`/dining-sessions/${id}/orders`, { sessionToken })

export const getMenu = (branchId: string) => api<MenuCategory[]>(`/menu/${branchId}`)

export const getAdminMenu = (accessToken: string, branchId: string) =>
  api<MenuCategory[]>(`/admin/branches/${branchId}/menu`, { accessToken })

export const getMenuItem = (id: string) => api<MenuItem>(`/menu/items/${id}`)

export const createCategory = (
  accessToken: string,
  body: { branchId: string; name: string; displayOrder?: number },
) => api<MenuCategory>('/admin/menu-categories', { method: 'POST', accessToken, body })

export const createMenuItem = (
  accessToken: string,
  body: {
    branchId: string
    categoryId: string
    name: string
    description?: string
    imageUrl?: string
    basePrice: number
    variants?: { name: string; price: number }[]
    addonGroups?: {
      name: string
      isRequired?: boolean
      minSelection?: number
      maxSelection?: number
      addons: { name: string; price: number }[]
    }[]
  },
) => api<MenuItem>('/admin/menu-items', { method: 'POST', accessToken, body })

export const updateMenuItem = (
  accessToken: string,
  id: string,
  body: {
    categoryId: string
    name: string
    description?: string
    imageUrl?: string
    basePrice: number
    variants?: { name: string; price: number }[]
    addonGroups?: {
      name: string
      isRequired?: boolean
      minSelection?: number
      maxSelection?: number
      addons: { name: string; price: number }[]
    }[]
  },
) => api<MenuItem>(`/admin/menu-items/${id}`, { method: 'PATCH', accessToken, body })

export const setMenuItemAvailability = (accessToken: string, id: string, isAvailable: boolean) =>
  api<{ id: string; isAvailable: boolean }>(`/admin/menu-items/${id}/availability`, {
    method: 'PATCH',
    accessToken,
    body: { isAvailable },
  })

export const calculateCart = (body: { branchId: string; items: CartItemInput[] }) =>
  api<CartQuote>('/cart/calculate', { method: 'POST', body })

export const identifyCustomer = (
  sessionToken: string,
  body: { diningSessionId: string; phone?: string; email?: string; name?: string },
) => api<{ customer: CustomerRecord; session: DiningSession }>('/customers/identify', { method: 'POST', sessionToken, body })

export const createPaymentIntent = (
  sessionToken: string,
  body: {
    branchId: string
    diningSessionId: string
    channel: 'ONLINE' | 'PAY_AT_TABLE'
    items: CartItemInput[]
  },
) => api<PaymentIntent>('/payment-intents', { method: 'POST', sessionToken, body })

export const confirmPayment = (sessionToken: string, id: string, paymentReference: string) =>
  api<Order>(`/payment-intents/${id}/confirm`, { method: 'POST', sessionToken, body: { paymentReference } })

export const cancelBill = (sessionToken: string, id: string) =>
  api<PaymentIntent>(`/bills/${id}/cancel`, { method: 'PATCH', sessionToken })

export const createDemoOrder = (
  sessionToken: string,
  body: {
    branchId: string
    diningSessionId: string
    items: CartItemInput[]
    paymentReference: string
    provider?: string
  },
) => api<Order>('/orders', { method: 'POST', sessionToken, body })

export const getOrder = (sessionToken: string, id: string) =>
  api<Order>(`/orders/${id}`, { sessionToken })

export const trackOrder = (sessionToken: string, id: string) =>
  api<Order>(`/orders/${id}/tracking`, { sessionToken })

export const STAFF_CANCEL_REASONS = [
  'Customer changed mind',
  'Item unavailable',
  'Kitchen issue',
  'Wrong order',
  'Duplicate order',
  'Other',
] as const

export const cancelOrder = (sessionToken: string, id: string) =>
  api<Order>(`/orders/${id}/cancel`, { method: 'POST', sessionToken })

export const adminCancelOrder = (accessToken: string, id: string, body: { reason: string; note?: string }) =>
  api<Order>(`/admin/orders/${id}/cancel`, { method: 'POST', accessToken, body })

export const kitchenOrders = (accessToken: string, branchId: string) =>
  api<Order[]>(`/kitchen/orders?branchId=${encodeURIComponent(branchId)}`, { accessToken })

export const startKitchenOrder = (accessToken: string, id: string) =>
  api<Order>(`/kitchen/orders/${id}/start`, { method: 'PATCH', accessToken })

export const markItemReady = (accessToken: string, id: string) =>
  api<OrderItem>(`/kitchen/order-items/${id}/ready`, { method: 'PATCH', accessToken })

export const waiterOrders = (accessToken: string) =>
  api<Order[]>('/waiters/me/orders', { accessToken })

export const readyItems = (accessToken: string) =>
  api<OrderItem[]>('/waiters/me/ready-items', { accessToken })

export const pendingBills = (accessToken: string) =>
  api<PaymentIntent[]>('/waiters/me/pending-bills', { accessToken })

export const collectBill = (accessToken: string, id: string, method: 'CASH' | 'CARD') =>
  api<Order>(`/bills/${id}/collect`, { method: 'PATCH', accessToken, body: { method } })

export const waiterCancelBill = (accessToken: string, id: string) =>
  api<PaymentIntent>(`/waiters/me/bills/${id}/cancel`, { method: 'PATCH', accessToken })

export const assistedOrder = (
  accessToken: string,
  body: {
    branchId: string
    tableId: string
    items: CartItemInput[]
    phone?: string
    email?: string
    name?: string
    method: 'CASH' | 'CARD'
  },
) => api<Order>('/waiter/assisted-orders', { method: 'POST', accessToken, body })

export const deliverItem = (accessToken: string, id: string) =>
  api<OrderItem>(`/order-items/${id}/deliver`, { method: 'PATCH', accessToken })

export const rateOrder = (
  sessionToken: string,
  body: { orderId: string; rating: number; feedback?: string },
) => api<unknown>('/ratings', { method: 'POST', sessionToken, body })

export const reportProblem = (
  sessionToken: string,
  body: { orderId: string; category: string; description: string },
) => api<unknown>('/complaints', { method: 'POST', sessionToken, body })

export const leaveTip = (sessionToken: string, body: { orderId: string; amount: number }) =>
  api<unknown>('/tips', { method: 'POST', sessionToken, body })

export const listBranchWaiters = (accessToken: string, branchId: string) =>
  api<WaiterBoardEntry[]>(`/admin/branches/${branchId}/waiters`, { accessToken })

export const setWaiterStatus = (accessToken: string, id: string, waiterStatus: 'IDLE' | 'OFFLINE') =>
  api<{ id: string; waiterStatus: WaiterStatus; lastIdleAt: string | null; activeOrders: number }>(
    `/admin/staff-assignments/${id}`,
    { method: 'PATCH', accessToken, body: { waiterStatus } },
  )

export const listStaff = (
  accessToken: string,
  query: { branchId?: string; role?: string; status?: string } = {},
) => {
  const params = new URLSearchParams()
  if (query.branchId) params.set('branchId', query.branchId)
  if (query.role) params.set('role', query.role)
  if (query.status) params.set('status', query.status)
  const search = params.toString()
  return api<StaffMember[]>(`/admin/users${search ? `?${search}` : ''}`, { accessToken })
}

export const setStaffActive = (accessToken: string, id: string, isActive: boolean) =>
  api<{ id: string; isActive: boolean }>(`/admin/users/${id}`, { method: 'PATCH', accessToken, body: { isActive } })

export const issueTemporaryPassword = (accessToken: string, id: string) =>
  api<{ id: string; temporaryPassword: string }>(`/admin/users/${id}/temporary-password`, { method: 'POST', accessToken })

export const createStaffUser = (
  accessToken: string,
  body: {
    firstName: string
    lastName?: string
    email: string
    password: string
    role: 'ADMIN' | 'MANAGER' | 'CHEF' | 'WAITER'
    branchId?: string
  },
) => api<{ id: string; email: string | null; role: string }>('/admin/users', { method: 'POST', accessToken, body })
