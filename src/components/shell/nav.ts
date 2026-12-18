import {
  BarChart3, Building2, ChefHat, ClipboardList, CreditCard, FileClock, HandCoins, LayoutDashboard, LayoutGrid,
  ListOrdered, MessageSquareWarning, Percent, QrCode, ReceiptText, RotateCcw, Settings, Star, Tags, UserCircle,
  UserRoundCheck, Users, UsersRound, UtensilsCrossed, type LucideIcon,
} from 'lucide-react'
import type { Capability } from '@/lib/auth/permissions'

export type NavItem = {
  label: string
  to: string
  icon: LucideIcon
  capability: Capability
  live?: boolean
  shortcut?: string
}

export type NavGroup = { label: string; items: NavItem[] }

export const navGroups: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, capability: 'dashboard', shortcut: 'G D' }],
  },
  {
    label: 'Live operations',
    items: [
      { label: 'Live orders', to: '/live/orders', icon: ListOrdered, capability: 'live.orders', live: true, shortcut: 'G L' },
      { label: 'Kitchen monitor', to: '/live/kitchen', icon: ChefHat, capability: 'live.kitchen', live: true },
      { label: 'Payments to collect', to: '/live/bills', icon: ReceiptText, capability: 'live.bills', live: true },
      { label: 'Floor & tables', to: '/live/floor', icon: LayoutGrid, capability: 'live.floor', live: true },
    ],
  },
  {
    label: 'Orders & payments',
    items: [
      { label: 'Orders', to: '/orders', icon: ClipboardList, capability: 'orders', shortcut: 'G O' },
      { label: 'Payments', to: '/payments', icon: CreditCard, capability: 'payments' },
      { label: 'Refunds', to: '/refunds', icon: RotateCcw, capability: 'refunds' },
    ],
  },
  {
    label: 'Customers & feedback',
    items: [
      { label: 'Customers', to: '/customers', icon: Users, capability: 'customers', shortcut: 'G C' },
      { label: 'Complaints', to: '/complaints', icon: MessageSquareWarning, capability: 'complaints' },
      { label: 'Ratings', to: '/ratings', icon: Star, capability: 'ratings' },
      { label: 'Tips', to: '/tips', icon: HandCoins, capability: 'tips' },
    ],
  },
  {
    label: 'Menu',
    items: [
      { label: 'Categories', to: '/menu/categories', icon: Tags, capability: 'menu' },
      { label: 'Menu items', to: '/menu/items', icon: UtensilsCrossed, capability: 'menu', shortcut: 'G M' },
      { label: 'Taxes', to: '/menu/taxes', icon: Percent, capability: 'menu.taxes' },
      { label: 'Offers', to: '/menu/offers', icon: Tags, capability: 'menu.offers' },
    ],
  },
  {
    label: 'Restaurant setup',
    items: [
      { label: 'Branches', to: '/setup/branches', icon: Building2, capability: 'setup.branches' },
      { label: 'Tables & QR', to: '/setup/tables', icon: QrCode, capability: 'setup.tables' },
    ],
  },
  {
    label: 'Staff',
    items: [
      { label: 'Staff', to: '/staff', icon: UsersRound, capability: 'staff' },
      { label: 'Waiter status', to: '/staff/waiters', icon: UserRoundCheck, capability: 'staff.waiters' },
    ],
  },
  {
    label: 'Insights',
    items: [
      { label: 'Reports', to: '/reports', icon: BarChart3, capability: 'reports' },
      { label: 'Audit log', to: '/audit', icon: FileClock, capability: 'audit' },
    ],
  },
  {
    label: 'System',
    items: [
      { label: 'Settings', to: '/settings', icon: Settings, capability: 'settings' },
      { label: 'Profile', to: '/profile', icon: UserCircle, capability: 'dashboard' },
    ],
  },
]
