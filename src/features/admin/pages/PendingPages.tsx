import {
  Ban, CreditCard, Download, FileClock, HandCoins, IndianRupee, MessageSquareWarning, Percent, Plus, ReceiptText,
  RotateCcw, Star, Tags, UserRoundCheck, Users, type LucideIcon,
} from 'lucide-react'
import { useParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/input'
import { Tip } from '@/components/ui/menu'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/controls'
import { KpiCard } from '@/components/domain/KpiCard'
import { PageHeader, type Crumb } from '@/components/domain/PageHeader'
import { PendingEndpoint, type PendingRoute } from '@/components/domain/States'
import { Mono } from '@/components/domain/bits'
import { useAuth } from '@/lib/auth/auth'
import { scopeOf, type Capability } from '@/lib/auth/permissions'

type PendingConfig = {
  title: string
  description: string
  crumbs: Crumb[]
  routes: PendingRoute[]
  columns: string[]
  filters?: string[]
  tabs?: string[]
  kpis?: { label: string; icon: LucideIcon }[]
  primary?: { label: string; icon: LucideIcon; route: string; capability?: Capability }
}

export const pendingPages = {
  bills: {
    title: 'Payments to collect',
    description: 'Pay-at-table and assisted bills waiting for a waiter to collect. Rows older than 10 minutes are highlighted.',
    crumbs: [{ label: 'Live operations' }, { label: 'Payments to collect' }],
    routes: [
      { method: 'GET', path: '/admin/bills?branchId&status=PAYMENT_PENDING' },
      { method: 'PATCH', path: '/admin/bills/:id/cancel' },
      { method: 'PATCH', path: '/admin/bills/:id/reassign' },
    ],
    columns: ['Table', 'Customer', 'Amount', 'Channel', 'Collector', 'Waiting', 'Status'],
    filters: ['Channel', 'Collector'],
    kpis: [{ label: 'Bills pending', icon: ReceiptText }, { label: 'Amount pending', icon: IndianRupee }, { label: 'Oldest bill', icon: FileClock }],
  },
  orders: {
    title: 'Orders',
    description: 'Every order across the branch, with filters, saved views, and CSV export.',
    crumbs: [{ label: 'Orders & payments' }, { label: 'Orders' }],
    routes: [{ method: 'GET', path: '/admin/orders?branchId&from&to&status&page&size' }],
    columns: ['Order #', 'Date / time', 'Table', 'Customer', 'Waiter', 'Channel', 'Items', 'Total', 'Status', 'Refund'],
    filters: ['Date range', 'Status', 'Channel', 'Waiter', 'Table'],
    tabs: ['Today', 'Cancelled today', 'Refunded this week', 'Has open complaint'],
  },
  payments: {
    title: 'Payments',
    description: 'Every captured payment with provider, method, and refund details. Includes daily cash vs card reconciliation per waiter.',
    crumbs: [{ label: 'Orders & payments' }, { label: 'Payments' }],
    routes: [{ method: 'GET', path: '/admin/payments?branchId&from&to&status&method' }],
    columns: ['Paid at', 'Order #', 'Provider', 'Method', 'Reference', 'Amount', 'Status', 'Refunded'],
    filters: ['Date range', 'Status', 'Method', 'Provider'],
    kpis: [{ label: 'Collected', icon: IndianRupee }, { label: 'Cash', icon: HandCoins }, { label: 'Card & online', icon: CreditCard }],
  },
  refunds: {
    title: 'Refunds',
    description: 'Ledger of every refund issued, who issued it, and why.',
    crumbs: [{ label: 'Orders & payments' }, { label: 'Refunds' }],
    routes: [{ method: 'GET', path: '/admin/refunds?branchId&from&to' }],
    columns: ['Date', 'Order #', 'Amount', 'Percent', 'Reason', 'Refunded by', 'Complaint'],
    filters: ['Date range', 'Staff member', 'Reason'],
    kpis: [{ label: 'Refunded', icon: RotateCcw }, { label: 'Refund count', icon: ReceiptText }, { label: 'Average percent', icon: Percent }],
  },
  customers: {
    title: 'Customers',
    description: 'Everyone who has identified at checkout, with visits, spend, and complaints.',
    crumbs: [{ label: 'Customers & feedback' }, { label: 'Customers' }],
    routes: [
      { method: 'GET', path: '/admin/customers?search&page&size' },
      { method: 'PATCH', path: '/admin/customers/:id/block' },
      { method: 'DELETE', path: '/admin/customers/:id' },
    ],
    columns: ['Name', 'Phone', 'Email', 'Status', 'Visits', 'Orders', 'Lifetime spend', 'Last visit', 'Complaints'],
  },
  complaints: {
    title: 'Complaints',
    description: 'The customer dispute queue and the main input to refunds.',
    crumbs: [{ label: 'Customers & feedback' }, { label: 'Complaints' }],
    routes: [
      { method: 'GET', path: '/admin/complaints?branchId&status' },
      { method: 'PATCH', path: '/admin/complaints/:id' },
    ],
    columns: ['Raised at', 'Order #', 'Table', 'Customer', 'Category', 'Snippet', 'Age', 'Status', 'Handler'],
    tabs: ['Open', 'In progress', 'Resolved', 'Closed'],
  },
  ratings: {
    title: 'Ratings',
    description: 'Post-meal ratings with distribution and trend. Low ratings link to a complaint follow-up.',
    crumbs: [{ label: 'Customers & feedback' }, { label: 'Ratings' }],
    routes: [{ method: 'GET', path: '/admin/ratings?branchId&from&to' }],
    columns: ['Rating', 'Comment', 'Order #', 'Waiter', 'Date'],
    filters: ['Rating', 'Waiter', 'Date range'],
    kpis: [{ label: 'Average rating', icon: Star }, { label: 'Ratings', icon: Users }, { label: 'Low (1–2)', icon: MessageSquareWarning }],
  },
  tips: {
    title: 'Tips',
    description: 'Tips per waiter for a period, with individual tips linked to their orders.',
    crumbs: [{ label: 'Customers & feedback' }, { label: 'Tips' }],
    routes: [{ method: 'GET', path: '/admin/tips?branchId&from&to' }],
    columns: ['Date', 'Order #', 'Waiter', 'Amount'],
    filters: ['Waiter', 'Date range'],
    kpis: [{ label: 'Total tips', icon: HandCoins }, { label: 'Average tip', icon: IndianRupee }, { label: 'Tipped orders', icon: ReceiptText }],
  },
  taxes: {
    title: 'Taxes',
    description: 'Tax configurations applied at checkout. Overlapping active periods for one branch are blocked.',
    crumbs: [{ label: 'Menu' }, { label: 'Taxes' }],
    routes: [{ method: 'GET', path: '/admin/tax-configurations' }, { method: 'POST', path: '/admin/tax-configurations' }],
    columns: ['Name', 'Percentage', 'Branch', 'Valid from', 'Valid until', 'Active'],
    primary: { label: 'New tax', icon: Plus, route: 'POST /admin/tax-configurations', capability: 'menu.taxes.edit' },
  },
  offers: {
    title: 'Offers',
    description: 'Time-boxed discounts, scheduled in the branch time zone.',
    crumbs: [{ label: 'Menu' }, { label: 'Offers' }],
    routes: [{ method: 'GET', path: '/admin/offers' }, { method: 'POST', path: '/admin/offers' }],
    columns: ['Title', 'Discount', 'Starts', 'Ends', 'Status'],
    primary: { label: 'New offer', icon: Tags, route: 'POST /admin/offers' },
  },
  waiters: {
    title: 'Waiter status',
    description: 'Live board of waiters: idle, engaged, or offline, with active orders and payments to collect.',
    crumbs: [{ label: 'Staff', to: '/staff' }, { label: 'Waiter status' }],
    routes: [
      { method: 'GET', path: '/admin/branches/:branchId/waiters' },
      { method: 'PATCH', path: '/admin/staff-assignments/:id' },
    ],
    columns: ['Waiter', 'Status', 'Active orders', 'Payments to collect', 'Last assigned', 'Last idle'],
    kpis: [{ label: 'Idle', icon: UserRoundCheck }, { label: 'Engaged', icon: Users }, { label: 'Offline', icon: Ban }],
  },
  audit: {
    title: 'Audit log',
    description: 'Immutable record of who did what, when, and from where.',
    crumbs: [{ label: 'Insights' }, { label: 'Audit log' }],
    routes: [{ method: 'GET', path: '/admin/audit-logs?actor&action&resourceType&from&to' }],
    columns: ['Time', 'Actor', 'Action', 'Resource', 'IP', 'Metadata'],
    filters: ['Actor', 'Action', 'Resource type', 'Date range'],
  },
} satisfies Record<string, PendingConfig>

export type PendingPageKey = keyof typeof pendingPages

export function PendingPage({ page }: { page: PendingPageKey }) {
  const config: PendingConfig = pendingPages[page]
  const { staff } = useAuth()
  const primary = config.primary
  const showPrimary = primary && (!primary.capability || scopeOf(staff?.user.role, primary.capability) === 'full')

  return (
    <>
      <PageHeader
        title={config.title}
        crumbs={config.crumbs}
        description={config.description}
        actions={
          <>
            <Tip content="Export is enabled once data loads">
              <span><Button variant="secondary" disabled><Download /> Export</Button></span>
            </Tip>
            {showPrimary && (
              <Tip content={`Waiting on ${primary.route}`}>
                <span><Button disabled><primary.icon /> {primary.label}</Button></span>
              </Tip>
            )}
          </>
        }
      />

      {config.kpis && (
        <section className="mb-6 grid gap-4 sm:grid-cols-3">
          {config.kpis.map((kpi) => <KpiCard key={kpi.label} label={kpi.label} icon={kpi.icon} pending={config.routes[0].path.split('?')[0]} />)}
        </section>
      )}

      {config.tabs && (
        <Tabs value={config.tabs[0]} className="mb-4">
          <TabsList>
            {config.tabs.map((tab) => <TabsTrigger key={tab} value={tab} disabled={tab !== config.tabs![0]}>{tab}</TabsTrigger>)}
          </TabsList>
        </Tabs>
      )}

      {config.filters && (
        <div className="mb-4 flex flex-wrap gap-2" aria-label="Filters (disabled until data loads)">
          <Input placeholder="Search…" disabled className="h-8 w-56" />
          {config.filters.map((filter) => (
            <Select key={filter} disabled className="h-8 w-40"><option>{filter}</option></Select>
          ))}
        </div>
      )}

      <PendingEndpoint routes={config.routes} columns={config.columns} />
    </>
  )
}

const detailPages = {
  order: { title: 'Order', parent: { label: 'Orders', to: '/orders' }, group: 'Orders & payments', routes: [{ method: 'GET', path: '/admin/orders/:id' }], sections: ['Summary', 'Items', 'Money', 'Payments', 'Timeline', 'Feedback', 'Audit'] },
  customer: { title: 'Customer', parent: { label: 'Customers', to: '/customers' }, group: 'Customers & feedback', routes: [{ method: 'GET', path: '/admin/customers/:id' }, { method: 'PATCH', path: '/admin/customers/:id' }], sections: ['Profile', 'Visits', 'Orders', 'Complaints', 'Ratings'] },
  complaint: { title: 'Complaint', parent: { label: 'Complaints', to: '/complaints' }, group: 'Customers & feedback', routes: [{ method: 'GET', path: '/admin/complaints/:id' }, { method: 'PATCH', path: '/admin/complaints/:id' }, { method: 'GET', path: '/admin/complaints/:id/notes' }], sections: ['Description', 'Order', 'Status', 'Internal notes', 'Resolution'] },
  staff: { title: 'Staff member', parent: { label: 'Staff', to: '/staff' }, group: 'Staff', routes: [{ method: 'GET', path: '/admin/users/:id' }, { method: 'PATCH', path: '/admin/users/:id' }], sections: ['Profile', 'Branch assignments', 'Activity', 'Audit'] },
} satisfies Record<string, { title: string; parent: Crumb; group: string; routes: PendingRoute[]; sections: string[] }>

export function PendingDetailPage({ page }: { page: keyof typeof detailPages }) {
  const config = detailPages[page]
  const params = useParams()
  const id = Object.values(params)[0] ?? ''
  return (
    <>
      <PageHeader
        title={config.title}
        crumbs={[{ label: config.group }, config.parent, { label: id.slice(0, 8) }]}
        meta={<Mono className="text-muted-foreground">{id}</Mono>}
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        <PendingEndpoint routes={config.routes} description={`The detail view (${config.sections.join(', ')}) will render here once the staff endpoint exists.`} />
        <aside className="rounded-lg border bg-card p-4 text-sm">
          <p className="mb-2 font-medium">Sections</p>
          <ul className="grid gap-1.5 text-muted-foreground">
            {config.sections.map((section) => <li key={section} className="flex items-center gap-2"><span className="size-1.5 rounded-full bg-border" />{section}</li>)}
          </ul>
        </aside>
      </div>
    </>
  )
}
