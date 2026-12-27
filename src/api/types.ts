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
  completedAt?: string | null
  cancelledAt?: string | null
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

/** `previous` is the last closed visit at this table, kept for "View last bill". */
export type SavedVisit = DiningCredentials & { previous?: DiningCredentials }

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
  latitude?: Money | null
  longitude?: Money | null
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
  /** What the guest can use to pay online. Set by the API. */
  payments: { online: boolean; demo: boolean }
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

export type BillAmounts = {
  ordersTotal: Money
  keptAfterCancellation: Money
  adjustments: Money
  billTotal: Money
  paid: Money
  refunded: Money
  refundDue: Money
  amountDue: Money
}

export type SessionBill = {
  id: string | null
  billNumber: string | null
  session: { id: string; status: string; startedAt: string; endedAt: string | null }
  branch: { id: string; code: string; name: string }
  table: { tableNumber: number } | null
  customer: { id: string; name: string | null; phone: string | null; email: string | null } | null
  orders: (Order & {
    rating: number | null
    tipAmount: Money
    refundStatus: string
    refundedAmount: Money
    payments: { id: string; provider: string; amount: Money; status: string; refundedAmount: Money; paidAt: string | null }[]
  })[]
  unpaid: PaymentIntent | null
  amounts: BillAmounts
}

export type OpenVisit = {
  id: string
  startedAt: string
  lastActiveAt: string
  table: { id: string; tableNumber: number }
  customer: { id: string; name: string | null; phone: string | null; email: string | null } | null
  bill: { id: string; billNumber: string } | null
  orders: { id: string; orderNumber: string; status: string; totalAmount: Money }[]
  amounts: BillAmounts
}

export type CustomerRecord = {
  id: string
  phone: string | null
  email: string | null
  name: string | null
}

export type DashboardOverview = {
  range: { from: string; to: string }
  previousRange: { from: string; to: string }
  revenue: { gross: Money; refunded: Money; net: Money }
  orders: number
  averageOrderValue: Money
  openComplaints: number
  averageRating: number | null
  ratings: number
  revenueByHour: { hour: number; revenue: Money }[]
  previousRevenueByHour: { hour: number; revenue: Money }[]
  paymentChannels: { channel: string; count: number; amount: Money }[]
}

export type SalesByItemRow = {
  menuItemId: string | null
  itemName: string
  quantity: number
  revenue: Money
  orderLines: number
}

export type AdminBill = {
  id: string
  channel: string
  collectionMethod: string | null
  status: string
  totalAmount: Money
  createdAt: string
  customer: { id: string; name: string | null; phone: string | null; email: string | null } | null
  collectorWaiter: { id: string; firstName: string; lastName: string | null } | null
  diningSession: {
    branchId: string
    table: { id: string; tableNumber: number } | null
  } | null
}

export type AdminBillPage = {
  items: AdminBill[]
  page: number
  size: number
  total: number
}

export type AdminComplaint = {
  id: string
  category: string
  description: string
  status: string
  createdAt: string
  order: {
    id: string
    orderNumber: string
    totalAmount: Money
    customer: { id: string; name: string | null; phone: string | null; email: string | null } | null
    diningSession: { branchId: string; table: { tableNumber: number } | null } | null
  }
}

export type AdminComplaintPage = {
  items: AdminComplaint[]
  page: number
  size: number
  total: number
}

/** One refund action from the refund ledger. */
export type RefundEntry = {
  id: string
  paymentId: string
  amount: Money
  /** Share of the paid amount this refund returned. */
  percent: Money
  /** FULL when this refund used up the rest of the payment. */
  kind: 'PARTIAL' | 'FULL'
  reason: string
  note: string | null
  createdAt: string
  refundedBy: { id: string; firstName: string; lastName: string | null } | null
}

export type AdminRefund = RefundEntry & {
  order: { id: string; orderNumber: string; totalAmount: Money; refundStatus: string }
  payment: { id: string; provider: string; providerReference: string; amount: Money }
}

export type AdminRefundPage = {
  items: AdminRefund[]
  page: number
  size: number
  total: number
  summary: { amount: Money; averagePercent: Money }
}

export type RefundOrderResult = {
  refund: RefundEntry
  order: { id: string; orderNumber: string; refundStatus: string; refundedAmount: Money; totalAmount: Money; refundableAmount: Money }
  settlement: 'RECORDED_ONLY'
}

export type AdminRating = {
  id: string
  rating: number
  feedback: string | null
  createdAt: string
  order: {
    id: string
    orderNumber: string
    waiter: { id: string; firstName: string; lastName: string | null } | null
  }
}

export type AdminRatingsPage = {
  items: AdminRating[]
  page: number
  size: number
  total: number
  average: number | null
  distribution: { rating: number; count: number }[]
}

export type AdminPayment = {
  id: string
  provider: string
  providerReference: string
  amount: Money
  status: string
  refundedAmount: Money
  refundPercent: Money | null
  paidAt: string | null
  createdAt: string
  method: string | null
  channel: string | null
  collectorWaiter: { id: string; firstName: string; lastName: string | null } | null
  order: { id: string; orderNumber: string }
}

export type AdminPaymentPage = {
  items: AdminPayment[]
  page: number
  size: number
  total: number
  summary: {
    collected: Money
    refunded: Money
    cash: Money
    cardAndOnline: Money
  }
}

export type AdminTip = {
  id: string
  amount: Money
  createdAt: string
  waiter: { id: string; firstName: string; lastName: string | null }
  order: { id: string; orderNumber: string }
}

export type AdminTipPage = {
  items: AdminTip[]
  page: number
  size: number
  total: number
  summary: {
    totalAmount: Money
    averageAmount: Money
  }
}

export type TaxConfiguration = {
  id: string
  name: string
  percentage: Money
  branchId: string | null
  isActive: boolean
  validFrom: string
  validUntil: string | null
  createdAt: string
  branch: { id: string; code: string; name: string } | null
}

export type OfferRecord = {
  id: string
  branchId: string
  title: string
  description: string | null
  discountPercentage: Money
  validFrom: string
  validTo: string
  isActive: boolean
  createdAt: string
  branch: { id: string; code: string; name: string }
}

export type AdminComplaintDetail = {
  id: string
  category: string
  description: string
  status: string
  createdAt: string
  updatedAt: string
  order: {
    id: string
    orderNumber: string
    totalAmount: Money
    status: string
    createdAt: string
    customer: { id: string; name: string | null; phone: string | null; email: string | null } | null
    diningSession: {
      branchId: string
      table: { id: string; tableNumber: number } | null
      branch: { id: string; code: string; name: string }
    } | null
  }
}

export type AuditLogEntry = {
  id: string
  actorId: string | null
  action: string
  resourceType: string
  resourceId: string
  metadata: unknown
  ipAddress: string | null
  createdAt: string
  actor: { id: string; firstName: string; lastName: string | null; email: string | null; role: string } | null
}

export type AuditLogPage = {
  items: AuditLogEntry[]
  page: number
  size: number
  total: number
}

export type AdminOrderDetail = {
  id: string
  orderNumber: string
  status: string
  refundStatus: string
  refundedAmount: Money
  subtotalAmount: Money
  taxPercentage: Money
  taxAmount: Money
  totalAmount: Money
  preparingStartedAt: string | null
  completedAt: string | null
  cancelledAt: string | null
  createdAt: string
  customer: { id: string; name: string | null; phone: string | null; email: string | null } | null
  waiter: { id: string; firstName: string; lastName: string | null } | null
  diningSession: {
    id: string
    branchId: string
    table: { id: string; tableNumber: number } | null
    branch: { id: string; code: string; name: string }
  } | null
  bill: { id: string; billNumber: string } | null
  items: {
    id: string
    itemName: string
    variantName: string | null
    quantity: number
    unitPrice: Money
    lineTotal: Money
    status: string
    readyAt: string | null
    deliveredAt: string | null
  }[]
  paymentIntent: {
    id: string
    channel: string
    collectionMethod: string | null
    status: string
    totalAmount: Money
    provider: string | null
    providerReference: string | null
    createdAt: string
  } | null
  payments: {
    id: string
    provider: string
    providerReference: string
    amount: Money
    status: string
    refundedAmount: Money
    refundPercent: Money | null
    paidAt: string | null
    refundedAt: string | null
  }[]
  refunds: RefundEntry[]
  /** What can still be refunded across captured payments. */
  refundableAmount: Money
  rating: { id: string; rating: number; feedback: string | null; createdAt: string } | null
  complaints: { id: string; category: string; description: string; status: string; createdAt: string }[]
  tips: {
    id: string
    amount: Money
    createdAt: string
    waiter: { id: string; firstName: string; lastName: string | null }
  }[]
  audit: AuditLogEntry[]
}

export type AdminCustomerDetail = {
  id: string
  name: string | null
  phone: string | null
  email: string | null
  isBlocked: boolean
  blockedAt: string | null
  createdAt: string
  sessions: {
    id: string
    startedAt: string
    endedAt: string | null
    status: string
    totalSpend: Money
    branch: { id: string; code: string; name: string }
    table: { tableNumber: number } | null
    bill: { id: string; billNumber: string } | null
  }[]
  orders: {
    id: string
    orderNumber: string
    status: string
    totalAmount: Money
    createdAt: string
    diningSession: { table: { tableNumber: number } | null } | null
  }[]
  complaints: {
    id: string
    category: string
    description: string
    status: string
    createdAt: string
    order: { orderNumber: string }
  }[]
  ratings: {
    id: string
    rating: number
    feedback: string | null
    createdAt: string
    order: { orderNumber: string }
  }[]
}

export type StaffMemberDetail = StaffMember & {
  assignments: {
    id: string
    waiterStatus: WaiterStatus | null
    activeOrders: number
    lastAssignedAt: string | null
    lastIdleAt: string | null
    branch: { id: string; code: string; name: string }
  }[]
  audit: AuditLogEntry[]
}

// ---- Admin report builders (GET /admin/reports/*) ----

export type ReportRange = { from: string; to: string }
export type ReportGrouping = 'day' | 'week' | 'month'
export type ReportPerson = { id: string; firstName: string; lastName: string | null }
export type DurationStats = { count: number; averageSeconds: number | null; p90Seconds: number | null }

export type SalesFigures = {
  gross: Money
  refunds: Money
  net: Money
  tax: Money
  orders: number
  averageOrderValue: Money
  cancelledOrders: number
}

export type SalesSummaryReport = {
  range: ReportRange
  groupBy: ReportGrouping
  tzOffset: number
  totals: SalesFigures
  buckets: (SalesFigures & { period: string })[]
}

export type ReportShare = { count: number; amount: Money; share: number }

export type PaymentsReport = {
  range: ReportRange
  totals: { count: number; amount: Money; refunded: Money; net: Money }
  byChannel: (ReportShare & { channel: string })[]
  byMethod: (ReportShare & { method: string })[]
  byWaiter: { waiter: ReportPerson; bills: number; cash: Money; card: Money; upi: Money; total: Money }[]
}

export type RefundsReport = {
  range: ReportRange
  refunds: {
    count: number
    amount: Money
    full: number
    partial: number
    byReason: { reason: string; count: number; amount: Money }[]
    byStaff: { staff: ReportPerson | null; count: number; amount: Money }[]
  }
  cancellations: {
    count: number
    amount: Money
    bySource: { source: 'CUSTOMER' | 'STAFF'; count: number; amount: Money }[]
    byReason: { reason: string; count: number; amount: Money }[]
    byStaff: { staff: ReportPerson | null; count: number; amount: Money }[]
  }
}

export type ServiceTimesReport = {
  range: ReportRange
  orders: number
  billWait: DurationStats
  timeToStart: DurationStats
  prep: DurationStats
  delivery: DurationStats
  total: DurationStats
}

export type StaffPerformanceReport = {
  range: ReportRange
  waiters: {
    waiter: ReportPerson
    ordersAssigned: number
    ordersServed: number
    billsCollected: number
    amountCollected: Money
    averageDeliverySeconds: number | null
    tips: number
    tipAmount: Money
    ratings: number
    averageRating: number | null
  }[]
}

export type CustomerInsightsReport = {
  range: ReportRange
  customers: number
  newCustomers: number
  returningCustomers: number
  visits: number
  visitsPerCustomer: number
  visitDistribution: { label: string; customers: number }[]
  topCustomers: {
    customer: { id: string; name: string | null; phone: string | null; email: string | null }
    orders: number
    spend: Money
    visits: number
  }[]
}

export type FeedbackReport = {
  range: ReportRange
  groupBy: ReportGrouping
  tzOffset: number
  ratings: {
    count: number
    average: number | null
    distribution: { rating: number; count: number }[]
    trend: { period: string; count: number; average: number | null }[]
  }
  complaints: {
    count: number
    open: number
    categories: { category: string; count: number; open: number; resolved: number }[]
    resolution: DurationStats
  }
}
