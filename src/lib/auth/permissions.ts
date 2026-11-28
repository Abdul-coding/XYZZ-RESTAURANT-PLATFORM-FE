import type { StaffRole } from '@/api/types'

export type Scope = 'full' | 'branch' | 'read'

export type Capability =
  | 'dashboard'
  | 'live.orders'
  | 'live.kitchen'
  | 'live.bills'
  | 'live.floor'
  | 'orders'
  | 'orders.cancel'
  | 'orders.refund'
  | 'payments'
  | 'refunds'
  | 'customers'
  | 'customers.block'
  | 'customers.delete'
  | 'complaints'
  | 'ratings'
  | 'tips'
  | 'menu'
  | 'menu.taxes'
  | 'menu.taxes.edit'
  | 'menu.offers'
  | 'setup.branches'
  | 'setup.tables'
  | 'staff'
  | 'staff.waiters'
  | 'reports'
  | 'audit'
  | 'settings'

const matrix: Record<Capability, Partial<Record<StaffRole, Scope>>> = {
  dashboard: { ADMIN: 'full', MANAGER: 'branch' },
  'live.orders': { ADMIN: 'full', MANAGER: 'branch' },
  'live.kitchen': { ADMIN: 'read', MANAGER: 'read' },
  'live.bills': { ADMIN: 'full', MANAGER: 'branch' },
  'live.floor': { ADMIN: 'full', MANAGER: 'branch' },
  orders: { ADMIN: 'full', MANAGER: 'branch' },
  'orders.cancel': { ADMIN: 'full', MANAGER: 'branch' },
  'orders.refund': { ADMIN: 'full', MANAGER: 'branch' },
  payments: { ADMIN: 'full', MANAGER: 'branch' },
  refunds: { ADMIN: 'full', MANAGER: 'branch' },
  customers: { ADMIN: 'full', MANAGER: 'branch' },
  'customers.block': { ADMIN: 'full', MANAGER: 'branch' },
  'customers.delete': { ADMIN: 'full' },
  complaints: { ADMIN: 'full', MANAGER: 'branch' },
  ratings: { ADMIN: 'full', MANAGER: 'branch' },
  tips: { ADMIN: 'full', MANAGER: 'branch' },
  menu: { ADMIN: 'full', MANAGER: 'branch' },
  'menu.taxes': { ADMIN: 'full', MANAGER: 'read' },
  'menu.taxes.edit': { ADMIN: 'full' },
  'menu.offers': { ADMIN: 'full', MANAGER: 'branch' },
  'setup.branches': { ADMIN: 'full' },
  'setup.tables': { ADMIN: 'full', MANAGER: 'branch' },
  staff: { ADMIN: 'full', MANAGER: 'branch' },
  'staff.waiters': { ADMIN: 'full', MANAGER: 'branch' },
  reports: { ADMIN: 'full', MANAGER: 'branch' },
  audit: { ADMIN: 'full', MANAGER: 'branch' },
  settings: { ADMIN: 'full' },
}

export function can(role: StaffRole | undefined, capability: Capability) {
  return Boolean(role && matrix[capability][role])
}

export function scopeOf(role: StaffRole | undefined, capability: Capability): Scope | undefined {
  return role ? matrix[capability][role] : undefined
}

export function canUseDashboard(role: StaffRole | undefined) {
  return role === 'ADMIN' || role === 'MANAGER'
}

export function canSeeAllBranches(role: StaffRole | undefined) {
  return role === 'ADMIN'
}

export function creatableRoles(role: StaffRole | undefined): StaffRole[] {
  if (role === 'ADMIN') return ['ADMIN', 'MANAGER', 'CHEF', 'WAITER']
  if (role === 'MANAGER') return ['CHEF', 'WAITER']
  return []
}
