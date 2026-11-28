export type ApiSuccess<T> = {
  success: true
  data: T
  message: string
}

export type ApiFailure = {
  success: false
  error: {
    code: string
    message: string
  }
}

export type Money = string | number

export type StaffRole = 'ADMIN' | 'MANAGER' | 'CHEF' | 'WAITER'

export type StaffUser = {
  id: string
  firstName: string
  role: StaffRole
}

export type StaffSession = {
  accessToken: string
  user: StaffUser
}

export type WaiterStatus = 'IDLE' | 'ENGAGED' | 'OFFLINE'

export type WaiterBoardEntry = {
  id: string
  userId: string
  firstName: string
  lastName: string | null
  email: string | null
  waiterStatus: WaiterStatus
  activeOrders: number
  pendingBills: number
  lastAssignedAt: string | null
  lastIdleAt: string | null
}

export type AdminOrder = {
  id: string
  orderNumber: string
  createdAt: string
  status: string
  refundStatus: string
  totalAmount: Money
  itemCount: number
  tableNumber: number | null
  customerName: string | null
  waiterName: string | null
  channel: string | null
}

export type AdminOrderPage = {
  items: AdminOrder[]
  page: number
  size: number
  total: number
}

export type AdminCustomer = {
  id: string
  name: string | null
  phone: string | null
  email: string | null
  isBlocked: boolean
  createdAt: string
  visits: number
  orders: number
  lifetimeSpend: Money
  lastVisit: string | null
  complaints: number
}

export type AdminCustomerPage = {
  items: AdminCustomer[]
  page: number
  size: number
  total: number
}

export type StaffMember = {
  id: string
  firstName: string
  lastName: string | null
  email: string | null
  phone: string | null
  role: StaffRole
  isActive: boolean
  lastLoginAt: string | null
  temporaryPassword: string | null
  createdAt: string
  branches: { id: string; code: string; name: string }[]
}

export type LoginResult = StaffSession & {
  refreshToken: string
}

export type DiningCredentials = {
  sessionId: string
  sessionToken: string
}

export type Health = {
  status: string
  service: string
  timestamp: string
}

export type Branch = {
  id: string
  code: string
  name: string
  address: string | null
  isActive: boolean
  createdAt?: string
}

export type RestaurantTable = {
  id: string
  branchId: string
  tableNumber: number
  qrToken: string
  status: string
  qrUrl?: string
  createdAt?: string
  updatedAt?: string
}

export type ScanResult = {
  branch: { id: string; name: string }
  table: { id: string; number: number }
  activeSession: { id: string; status: string; sessionToken: string } | null
}

export type DiningSession = {
  id: string
  branchId: string
  tableId: string
  customerId: string | null
  sessionToken: string
  status: string
  totalSpend: Money
}

export type Addon = {
  id: string
  name: string
  price: Money
  isAvailable: boolean
}

export type AddonGroup = {
  id: string
  name: string
  isRequired?: boolean
  minSelection: number
  maxSelection: number
  addons: Addon[]
}

export type Variant = {
  id: string
  name: string
  price: Money
  isAvailable: boolean
}

export type MenuItem = {
  id: string
  branchId?: string
  categoryId?: string
  name: string
  description: string | null
  imageUrl: string | null
  basePrice: Money
  isAvailable?: boolean
  displayOrder?: number
  updatedAt?: string
  variants: Variant[]
  addonGroups: AddonGroup[]
}

export type MenuCategory = {
  id: string
  name: string
  displayOrder?: number
  isActive?: boolean
  items: MenuItem[]
}

export type CartItemInput = {
  menuItemId: string
  variantId?: string
  quantity: number
  addonIds?: string[]
}

export type CartQuote = {
  subtotal: Money
  taxPercentage: Money
  taxAmount: Money
  total: Money
}

export type OrderItem = {
  id: string
  itemName: string
  variantName: string | null
  quantity: number
  unitPrice?: Money
  lineTotal: Money
  status: string
  readyAt?: string | null
  deliveredAt?: string | null
  order?: { diningSession?: { table?: { tableNumber: number } } }
}

export type Order = {
  id: string
  orderNumber: string
  status: string
  subtotalAmount?: Money
  taxPercentage?: Money
  taxAmount?: Money
  totalAmount: Money
  waiterId?: string | null
  diningSessionId?: string
  preparingStartedAt?: string | null
  createdAt: string
  items: OrderItem[]
  diningSession?: { id?: string; table?: { tableNumber: number } }
}

export type PaymentIntent = {
  id: string
  channel: string
  status: string
  totalAmount: Money
  diningSession?: { table?: { tableNumber: number } }
  customer?: { name: string | null; phone: string | null; email: string | null }
}

export type CustomerRecord = {
  id: string
  phone: string | null
  email: string | null
  name: string | null
}
