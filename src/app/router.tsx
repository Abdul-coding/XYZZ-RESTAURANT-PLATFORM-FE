import { lazy, type ComponentType, type ReactNode } from 'react'
import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom'
import { AppShell } from '@/components/shell/AppShell'
import { RequireCapability, RequireDashboard } from '@/components/shell/guards'
import { CustomerHome } from '@/features/customer/CustomerHome'
import { TableSession } from '@/features/customer/TableSession'
import { LoginPage } from '@/features/admin/pages/system/LoginPage'
import { NotFoundPage } from '@/features/admin/pages/system/StatusPages'
import { StaffLayout } from '@/features/staff/StaffLayout'
import { KitchenPage } from '@/features/staff/kitchen/KitchenPage'
import { WaiterPage } from '@/features/staff/waiter/WaiterPage'
import { AuthProvider } from '@/lib/auth/auth'
import type { Capability } from '@/lib/auth/permissions'
import { App } from './App'

function page<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) {
  return lazy(async () => ({ default: (await load())[name] }))
}

const DashboardPage = page(() => import('@/features/admin/pages/DashboardPage'), 'DashboardPage')
const LiveOrdersPage = page(() => import('@/features/admin/pages/live/LiveOrdersPage'), 'LiveOrdersPage')
const KitchenMonitorPage = page(() => import('@/features/admin/pages/live/KitchenMonitorPage'), 'KitchenMonitorPage')
const FloorPage = page(() => import('@/features/admin/pages/live/FloorPage'), 'FloorPage')
const CategoriesPage = page(() => import('@/features/admin/pages/menu/CategoriesPage'), 'CategoriesPage')
const MenuItemsPage = page(() => import('@/features/admin/pages/menu/MenuItemsPage'), 'MenuItemsPage')
const ItemEditorPage = page(() => import('@/features/admin/pages/menu/ItemEditorPage'), 'ItemEditorPage')
const BranchesPage = page(() => import('@/features/admin/pages/setup/BranchesPage'), 'BranchesPage')
const BranchDetailPage = page(() => import('@/features/admin/pages/setup/BranchDetailPage'), 'BranchDetailPage')
const TablesPage = page(() => import('@/features/admin/pages/setup/TablesPage'), 'TablesPage')
const StaffPage = page(() => import('@/features/admin/pages/staff/StaffPage'), 'StaffPage')
const OrdersPage = page(() => import('@/features/admin/pages/orders/OrdersPage'), 'OrdersPage')
const OrderDetailPage = page(() => import('@/features/admin/pages/orders/OrderDetailPage'), 'OrderDetailPage')
const PaymentsPage = page(() => import('@/features/admin/pages/orders/PaymentsPage'), 'PaymentsPage')
const RefundsPage = page(() => import('@/features/admin/pages/orders/RefundsPage'), 'RefundsPage')
const CustomersPage = page(() => import('@/features/admin/pages/customers/CustomersPage'), 'CustomersPage')
const CustomerDetailPage = page(() => import('@/features/admin/pages/customers/CustomerDetailPage'), 'CustomerDetailPage')
const ComplaintsPage = page(() => import('@/features/admin/pages/customers/ComplaintsPage'), 'ComplaintsPage')
const ComplaintDetailPage = page(() => import('@/features/admin/pages/customers/ComplaintDetailPage'), 'ComplaintDetailPage')
const RatingsPage = page(() => import('@/features/admin/pages/customers/RatingsPage'), 'RatingsPage')
const TipsPage = page(() => import('@/features/admin/pages/customers/TipsPage'), 'TipsPage')
const SessionBillPage = page(() => import('@/features/admin/pages/orders/SessionBillPage'), 'SessionBillPage')
const BillsPage = page(() => import('@/features/admin/pages/live/BillsPage'), 'BillsPage')
const WaiterStatusPage = page(() => import('@/features/admin/pages/staff/WaiterStatusPage'), 'WaiterStatusPage')
const StaffDetailPage = page(() => import('@/features/admin/pages/staff/StaffDetailPage'), 'StaffDetailPage')
const ReportsPage = page(() => import('@/features/admin/pages/insights/ReportsPage'), 'ReportsPage')
const AuditPage = page(() => import('@/features/admin/pages/insights/AuditPage'), 'AuditPage')
const TaxesPage = page(() => import('@/features/admin/pages/menu/TaxesPage'), 'TaxesPage')
const OffersPage = page(() => import('@/features/admin/pages/menu/OffersPage'), 'OffersPage')
const SettingsPage = page(() => import('@/features/admin/pages/system/SettingsPage'), 'SettingsPage')
const ProfilePage = page(() => import('@/features/admin/pages/system/ProfilePage'), 'ProfilePage')

function gate(capability: Capability, element: ReactNode) {
  return <RequireCapability capability={capability}>{element}</RequireCapability>
}

function Root() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  )
}

export const router = createBrowserRouter([
  {
    element: <Root />,
    children: [
      {
        path: '/',
        element: <App />,
        children: [
          { index: true, element: <CustomerHome /> },
          { path: 't/:qrToken', element: <TableSession /> },
        ],
      },
      { path: '/login', element: <LoginPage /> },
      { path: '/staff/login', element: <Navigate to="/login" replace /> },
      {
        path: '/ops',
        element: <StaffLayout />,
        children: [
          { index: true, element: null },
          { path: 'kitchen', element: <KitchenPage /> },
          { path: 'service', element: <WaiterPage /> },
        ],
      },
      {
        element: <RequireDashboard><AppShell /></RequireDashboard>,
        children: [
          { path: '/dashboard', element: gate('dashboard', <DashboardPage />) },

          { path: '/live', element: <Navigate to="/live/orders" replace /> },
          { path: '/live/orders', element: gate('live.orders', <LiveOrdersPage />) },
          { path: '/live/kitchen', element: gate('live.kitchen', <KitchenMonitorPage />) },
          { path: '/live/bills', element: gate('live.bills', <BillsPage />) },
          { path: '/live/floor', element: gate('live.floor', <FloorPage />) },

          { path: '/orders', element: gate('orders', <OrdersPage />) },
          { path: '/orders/:orderId', element: gate('orders', <OrderDetailPage />) },
          { path: '/bills/:billId', element: gate('orders', <SessionBillPage />) },
          { path: '/payments', element: gate('payments', <PaymentsPage />) },
          { path: '/refunds', element: gate('refunds', <RefundsPage />) },

          { path: '/customers', element: gate('customers', <CustomersPage />) },
          { path: '/customers/:customerId', element: gate('customers', <CustomerDetailPage />) },
          { path: '/complaints', element: gate('complaints', <ComplaintsPage />) },
          { path: '/complaints/:complaintId', element: gate('complaints', <ComplaintDetailPage />) },
          { path: '/ratings', element: gate('ratings', <RatingsPage />) },
          { path: '/tips', element: gate('tips', <TipsPage />) },

          { path: '/menu', element: <Navigate to="/menu/items" replace /> },
          { path: '/menu/categories', element: gate('menu', <CategoriesPage />) },
          { path: '/menu/items', element: gate('menu', <MenuItemsPage />) },
          { path: '/menu/items/new', element: gate('menu', <ItemEditorPage />) },
          { path: '/menu/items/:itemId', element: gate('menu', <ItemEditorPage />) },
          { path: '/menu/taxes', element: gate('menu.taxes', <TaxesPage />) },
          { path: '/menu/offers', element: gate('menu.offers', <OffersPage />) },

          { path: '/setup/branches', element: gate('setup.branches', <BranchesPage />) },
          { path: '/setup/branches/:branchId', element: gate('setup.branches', <BranchDetailPage />) },
          { path: '/setup/tables', element: gate('setup.tables', <TablesPage />) },

          { path: '/staff', element: gate('staff', <StaffPage />) },
          { path: '/staff/waiters', element: gate('staff.waiters', <WaiterStatusPage />) },
          { path: '/staff/:userId', element: gate('staff', <StaffDetailPage />) },

          { path: '/reports', element: gate('reports', <ReportsPage />) },
          { path: '/audit', element: gate('audit', <AuditPage />) },

          { path: '/settings', element: gate('settings', <SettingsPage />) },
          { path: '/profile', element: <ProfilePage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
])
