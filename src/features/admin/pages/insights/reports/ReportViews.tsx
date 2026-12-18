import type { UseQueryResult } from '@tanstack/react-query'
import { format, parseISO } from 'date-fns'
import type { LucideIcon } from 'lucide-react'
import { BarChart3, Clock, CreditCard, MessageSquareHeart, PieChart, RotateCcw, UserRound, UsersRound } from 'lucide-react'
import { lazy, Suspense, useState, type ReactNode } from 'react'
import { formatMoney } from '@/api/money'
import type { DurationStats, Money, ReportGrouping, ReportPerson } from '@/api/types'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Segmented, Skeleton } from '@/components/ui/controls'
import { EmptyState, ErrorState } from '@/components/domain/States'
import { formatSeconds } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useAdminReport, useSalesByItem } from '../../../queries'

const ReportChart = lazy(() => import('./ReportChart'))

export type ReportScope = { branchId: string | null; from: string; to: string; tzOffset: number; enabled: boolean }

// ---------- formatting ----------

const personName = (person: ReportPerson | null | undefined) =>
  (person ? `${person.firstName} ${person.lastName ?? ''}`.trim() : 'Unknown')

function periodLabel(period: string, grouping: ReportGrouping) {
  const date = parseISO(period)
  if (grouping === 'month') return format(date, 'MMM yyyy')
  if (grouping === 'week') return `Wk ${format(date, 'd MMM')}`
  return format(date, 'd MMM')
}

const titleCase = (value: string) =>
  value.toLowerCase().split('_').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')

const methodLabel: Record<string, string> = { CASH: 'Cash', CARD: 'Card', UPI: 'UPI', ONLINE: 'Online (gateway)' }

// ---------- building blocks ----------

function ReportCard({ title, description, action, children }: {
  title: string
  description: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        {action}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

function ReportBody<T>({ query, icon, emptyTitle, isEmpty, children }: {
  query: UseQueryResult<T>
  icon: LucideIcon
  emptyTitle: string
  isEmpty: (data: T) => boolean
  children: (data: T) => ReactNode
}) {
  if (query.isLoading) {
    return <div className="grid gap-2">{[0, 1, 2, 3].map((row) => <Skeleton key={row} className="h-9" />)}</div>
  }
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />
  if (!query.data || isEmpty(query.data)) {
    return <EmptyState icon={icon} title={emptyTitle} description="Try a wider date range or another branch." className="py-8" />
  }
  return <div className={cn('grid gap-5 transition-opacity', query.isFetching && 'opacity-60')}>{children(query.data)}</div>
}

function Stats({ items }: { items: { label: string; value: ReactNode; hint?: ReactNode }[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {items.map((item) => (
        <div key={item.label} className="rounded-md border px-3 py-2">
          <div className="text-xs text-muted-foreground">{item.label}</div>
          <div className="tabular mt-0.5 text-lg font-semibold tracking-tight">{item.value}</div>
          {item.hint ? <div className="text-[11px] text-muted-foreground">{item.hint}</div> : null}
        </div>
      ))}
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-2">
      <h4 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</h4>
      {children}
    </section>
  )
}

/** Ranked rows like the sales-by-item list, with an optional share bar under each label. */
function RankedList({ rows, empty = 'Nothing to show.' }: {
  rows: { key: string; label: ReactNode; detail?: ReactNode; value: ReactNode; share?: number }[]
  empty?: string
}) {
  if (!rows.length) return <p className="rounded-md border px-3 py-3 text-sm text-muted-foreground">{empty}</p>
  return (
    <ul className="divide-y rounded-md border">
      {rows.map((row, index) => (
        <li key={row.key} className="flex items-center gap-3 px-3 py-2 text-sm">
          <span className="tabular w-5 text-xs text-muted-foreground">{index + 1}</span>
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium">{row.label}</div>
            {row.share !== undefined ? (
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-info" style={{ width: `${Math.min(100, Math.max(0, row.share))}%` }} />
              </div>
            ) : null}
          </div>
          {row.detail ? <span className="tabular text-muted-foreground">{row.detail}</span> : null}
          <span className="tabular font-medium">{row.value}</span>
        </li>
      ))}
    </ul>
  )
}

function Table({ head, rows, align }: { head: string[]; rows: { key: string; cells: ReactNode[] }[]; align?: ('left' | 'right')[] }) {
  return (
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-xs text-muted-foreground">
          <tr>
            {head.map((cell, index) => (
              <th key={cell} className={cn('whitespace-nowrap px-3 py-2 font-medium', (align?.[index] ?? (index ? 'right' : 'left')) === 'right' ? 'text-right' : 'text-left')}>{cell}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((row) => (
            <tr key={row.key}>
              {row.cells.map((cell, index) => (
                <td key={index} className={cn('tabular whitespace-nowrap px-3 py-2', (align?.[index] ?? (index ? 'right' : 'left')) === 'right' ? 'text-right' : 'text-left font-medium')}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Chart(props: Parameters<typeof ReportChart>[0]) {
  return (
    <Suspense fallback={<Skeleton className="h-[220px] w-full" />}>
      <ReportChart {...props} />
    </Suspense>
  )
}

const groupingOptions: { value: ReportGrouping; label: string }[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
]

const asNumber = (value: Money) => Number(value)

// ---------- reports ----------

export function SalesSummaryReportView({ scope }: { scope: ReportScope }) {
  const [groupBy, setGroupBy] = useState<ReportGrouping>('day')
  const query = useAdminReport('sales-summary', { ...scope, groupBy })
  return (
    <ReportCard
      title="Sales summary"
      description="Net revenue per period. Cancelled orders are left out of revenue and counted apart."
      action={<Segmented value={groupBy} onChange={setGroupBy} options={groupingOptions} />}
    >
      <ReportBody query={query} icon={BarChart3} emptyTitle="No sales in this range" isEmpty={(data) => data.totals.orders === 0 && data.totals.cancelledOrders === 0}>
        {(data) => (
          <>
            <Stats items={[
              { label: 'Gross', value: formatMoney(data.totals.gross) },
              { label: 'Refunds', value: formatMoney(data.totals.refunds) },
              { label: 'Net', value: formatMoney(data.totals.net) },
              { label: 'Tax collected', value: formatMoney(data.totals.tax) },
              { label: 'Orders', value: data.totals.orders, hint: data.totals.cancelledOrders ? `${data.totals.cancelledOrders} cancelled` : undefined },
              { label: 'Avg order value', value: formatMoney(data.totals.averageOrderValue) },
            ]} />
            <Chart
              name="Net revenue"
              format={(value) => formatMoney(value)}
              data={data.buckets.map((bucket) => ({ label: periodLabel(bucket.period, data.groupBy), value: asNumber(bucket.net) }))}
            />
            <Table
              head={['Period', 'Orders', 'Gross', 'Refunds', 'Net', 'Tax', 'AOV']}
              rows={data.buckets.filter((bucket) => bucket.orders || bucket.cancelledOrders).reverse().map((bucket) => ({
                key: bucket.period,
                cells: [
                  periodLabel(bucket.period, data.groupBy),
                  bucket.orders,
                  formatMoney(bucket.gross),
                  formatMoney(bucket.refunds),
                  formatMoney(bucket.net),
                  formatMoney(bucket.tax),
                  formatMoney(bucket.averageOrderValue),
                ],
              }))}
            />
          </>
        )}
      </ReportBody>
    </ReportCard>
  )
}

export function SalesByItemReportView({ scope }: { scope: ReportScope }) {
  const sales = useSalesByItem({ ...scope, limit: 15 })
  return (
    <ReportCard title="Sales by item" description="Highest revenue first, cancelled orders excluded.">
      <ReportBody query={sales} icon={PieChart} emptyTitle="No item sales in this range" isEmpty={(data) => data.length === 0}>
        {(data) => {
          const total = data.reduce((sum, item) => sum + asNumber(item.revenue), 0)
          return (
            <RankedList rows={data.map((item, index) => ({
              key: `${item.menuItemId ?? item.itemName}-${index}`,
              label: item.itemName,
              detail: `${item.quantity}×`,
              value: formatMoney(item.revenue),
              share: total ? (asNumber(item.revenue) / total) * 100 : 0,
            }))} />
          )
        }}
      </ReportBody>
    </ReportCard>
  )
}

export function PaymentsReportView({ scope }: { scope: ReportScope }) {
  const query = useAdminReport('payments', scope)
  return (
    <ReportCard title="Payments" description="Paid bills by channel and collection method, and what each waiter collected.">
      <ReportBody query={query} icon={CreditCard} emptyTitle="No payments in this range" isEmpty={(data) => data.totals.count === 0}>
        {(data) => (
          <>
            <Stats items={[
              { label: 'Bills paid', value: data.totals.count },
              { label: 'Collected', value: formatMoney(data.totals.amount) },
              { label: 'Refunded', value: formatMoney(data.totals.refunded) },
              { label: 'Net', value: formatMoney(data.totals.net) },
            ]} />
            <div className="grid gap-5 lg:grid-cols-2">
              <Section title="By channel">
                <RankedList rows={data.byChannel.map((entry) => ({
                  key: entry.channel, label: titleCase(entry.channel), detail: `${entry.count} · ${entry.share}%`, value: formatMoney(entry.amount), share: entry.share,
                }))} />
              </Section>
              <Section title="By collection method">
                <RankedList rows={data.byMethod.map((entry) => ({
                  key: entry.method, label: methodLabel[entry.method] ?? titleCase(entry.method), detail: `${entry.count} · ${entry.share}%`, value: formatMoney(entry.amount), share: entry.share,
                }))} />
              </Section>
            </div>
            <Section title="Collected per waiter">
              {data.byWaiter.length ? (
                <Table
                  head={['Waiter', 'Bills', 'Cash', 'Card', 'UPI', 'Total']}
                  rows={data.byWaiter.map((row) => ({
                    key: row.waiter.id,
                    cells: [personName(row.waiter), row.bills, formatMoney(row.cash), formatMoney(row.card), formatMoney(row.upi), formatMoney(row.total)],
                  }))}
                />
              ) : <RankedList rows={[]} empty="No bills were collected by waiters in this range." />}
            </Section>
          </>
        )}
      </ReportBody>
    </ReportCard>
  )
}

export function RefundsReportView({ scope }: { scope: ReportScope }) {
  const query = useAdminReport('refunds', scope)
  return (
    <ReportCard title="Refunds & cancellations" description="Refunds by refund date and cancellations by cancel date, each with its reasons.">
      <ReportBody query={query} icon={RotateCcw} emptyTitle="No refunds or cancellations in this range" isEmpty={(data) => data.refunds.count === 0 && data.cancellations.count === 0}>
        {(data) => (
          <>
            <Stats items={[
              { label: 'Refunds', value: data.refunds.count, hint: `${data.refunds.full} full · ${data.refunds.partial} partial` },
              { label: 'Refunded', value: formatMoney(data.refunds.amount) },
              { label: 'Cancellations', value: data.cancellations.count },
              { label: 'Cancelled value', value: formatMoney(data.cancellations.amount) },
              ...data.cancellations.bySource.map((entry) => ({
                label: entry.source === 'CUSTOMER' ? 'By customers' : 'By staff', value: entry.count,
              })),
            ]} />
            <div className="grid gap-5 lg:grid-cols-2">
              <Section title="Cancellation reasons">
                <RankedList rows={data.cancellations.byReason.map((entry) => ({
                  key: entry.reason, label: entry.reason, detail: `${entry.count}×`, value: formatMoney(entry.amount),
                  share: data.cancellations.count ? (entry.count / data.cancellations.count) * 100 : 0,
                }))} empty="No cancellations." />
              </Section>
              <Section title="Cancelled by staff member">
                <RankedList rows={data.cancellations.byStaff.map((entry, index) => ({
                  key: entry.staff?.id ?? `unknown-${index}`, label: personName(entry.staff), detail: `${entry.count}×`, value: formatMoney(entry.amount),
                }))} empty="No staff cancellations." />
              </Section>
            </div>
            <div className="grid gap-5 lg:grid-cols-2">
              <Section title="Refund reasons">
                <RankedList rows={(data.refunds.byReason ?? []).map((entry) => ({
                  key: entry.reason, label: entry.reason, detail: `${entry.count}×`, value: formatMoney(entry.amount),
                  share: data.refunds.count ? (entry.count / data.refunds.count) * 100 : 0,
                }))} empty="No refunds." />
              </Section>
              <Section title="Refunded by staff member">
                <RankedList rows={data.refunds.byStaff.map((entry, index) => ({
                  key: entry.staff?.id ?? `unknown-${index}`, label: personName(entry.staff), detail: `${entry.count}×`, value: formatMoney(entry.amount),
                }))} empty="No refunds." />
              </Section>
            </div>
          </>
        )}
      </ReportBody>
    </ReportCard>
  )
}

const stages: { key: 'billWait' | 'timeToStart' | 'prep' | 'delivery' | 'total'; label: string; help: string }[] = [
  { key: 'billWait', label: 'Bill wait', help: 'Table bill raised until a waiter collects it' },
  { key: 'timeToStart', label: 'Time to start', help: 'Order placed until the kitchen starts it' },
  { key: 'prep', label: 'Prep', help: 'Kitchen start until the last item is ready' },
  { key: 'delivery', label: 'Delivery', help: 'Last item ready until the last item is served' },
  { key: 'total', label: 'Total', help: 'Order placed until it is completed' },
]

export function ServiceTimesReportView({ scope }: { scope: ReportScope }) {
  const query = useAdminReport('service-times', scope)
  return (
    <ReportCard title="Service times" description="Each stage for orders placed in this range: average and 90th percentile.">
      <ReportBody query={query} icon={Clock} emptyTitle="No orders in this range" isEmpty={(data) => data.orders === 0}>
        {(data) => {
          const longest = Math.max(1, ...stages.map((stage) => (data[stage.key] as DurationStats).p90Seconds ?? 0))
          return (
            <>
              <Stats items={stages.map((stage) => ({
                label: stage.label,
                value: formatSeconds(data[stage.key].averageSeconds),
                hint: data[stage.key].count ? `p90 ${formatSeconds(data[stage.key].p90Seconds)}` : 'No data yet',
              }))} />
              <Table
                head={['Stage', 'Orders measured', 'Average', '90th percentile', '']}
                align={['left', 'right', 'right', 'right', 'left']}
                rows={stages.map((stage) => {
                  const stats = data[stage.key]
                  return {
                    key: stage.key,
                    cells: [
                      <span key="label" title={stage.help}>{stage.label}<span className="block text-[11px] font-normal text-muted-foreground">{stage.help}</span></span>,
                      stats.count,
                      formatSeconds(stats.averageSeconds),
                      formatSeconds(stats.p90Seconds),
                      <div key="bar" className="relative h-1.5 w-32 overflow-hidden rounded-full bg-muted">
                        <div className="absolute inset-y-0 left-0 rounded-full bg-info/35" style={{ width: `${((stats.p90Seconds ?? 0) / longest) * 100}%` }} />
                        <div className="absolute inset-y-0 left-0 rounded-full bg-info" style={{ width: `${((stats.averageSeconds ?? 0) / longest) * 100}%` }} />
                      </div>,
                    ],
                  }
                })}
              />
            </>
          )
        }}
      </ReportBody>
    </ReportCard>
  )
}

export function StaffPerformanceReportView({ scope }: { scope: ReportScope }) {
  const query = useAdminReport('staff-performance', scope)
  return (
    <ReportCard title="Staff performance" description="Per waiter, for orders placed in this range. Most orders served first.">
      <ReportBody query={query} icon={UserRound} emptyTitle="No waiter activity in this range" isEmpty={(data) => data.waiters.length === 0}>
        {(data) => (
          <Table
            head={['Waiter', 'Orders', 'Served', 'Bills collected', 'Collected', 'Avg delivery', 'Tips', 'Rating']}
            rows={data.waiters.map((row) => ({
              key: row.waiter.id,
              cells: [
                personName(row.waiter),
                row.ordersAssigned,
                row.ordersServed,
                row.billsCollected,
                formatMoney(row.amountCollected),
                formatSeconds(row.averageDeliverySeconds),
                row.tips ? `${formatMoney(row.tipAmount)} (${row.tips})` : '—',
                row.averageRating !== null ? `${row.averageRating.toFixed(1)} ★ (${row.ratings})` : '—',
              ],
            }))}
          />
        )}
      </ReportBody>
    </ReportCard>
  )
}

export function CustomerInsightsReportView({ scope }: { scope: ReportScope }) {
  const query = useAdminReport('customers', { ...scope, limit: 10 })
  return (
    <ReportCard title="Customer insights" description="Customers who visited in this range. New means their first visit was in this range.">
      <ReportBody query={query} icon={UsersRound} emptyTitle="No customer visits in this range" isEmpty={(data) => data.customers === 0}>
        {(data) => (
          <>
            <Stats items={[
              { label: 'Customers', value: data.customers },
              { label: 'New', value: data.newCustomers, hint: `${Math.round((data.newCustomers / data.customers) * 100)}%` },
              { label: 'Returning', value: data.returningCustomers, hint: `${Math.round((data.returningCustomers / data.customers) * 100)}%` },
              { label: 'Visits', value: data.visits },
              { label: 'Visits per customer', value: data.visitsPerCustomer.toFixed(2) },
            ]} />
            <div className="grid gap-5 lg:grid-cols-[1fr_2fr]">
              <Section title="Visits per customer">
                <RankedList rows={data.visitDistribution.map((entry) => ({
                  key: entry.label, label: entry.label, value: entry.customers,
                  share: data.customers ? (entry.customers / data.customers) * 100 : 0,
                }))} />
              </Section>
              <Section title="Top customers by spend">
                <RankedList rows={data.topCustomers.map((entry) => ({
                  key: entry.customer.id,
                  label: entry.customer.name || entry.customer.phone || entry.customer.email || 'Guest',
                  detail: `${entry.orders} ${entry.orders === 1 ? 'order' : 'orders'} · ${entry.visits} ${entry.visits === 1 ? 'visit' : 'visits'}`,
                  value: formatMoney(entry.spend),
                }))} empty="No orders from known customers." />
              </Section>
            </div>
          </>
        )}
      </ReportBody>
    </ReportCard>
  )
}

export function FeedbackReportView({ scope }: { scope: ReportScope }) {
  const [groupBy, setGroupBy] = useState<ReportGrouping>('day')
  const query = useAdminReport('feedback', { ...scope, groupBy })
  return (
    <ReportCard
      title="Feedback"
      description="Ratings and complaints made in this range. Resolution time runs to the complaint's last update."
      action={<Segmented value={groupBy} onChange={setGroupBy} options={groupingOptions} />}
    >
      <ReportBody query={query} icon={MessageSquareHeart} emptyTitle="No ratings or complaints in this range" isEmpty={(data) => data.ratings.count === 0 && data.complaints.count === 0}>
        {(data) => (
          <>
            <Stats items={[
              { label: 'Average rating', value: data.ratings.average !== null ? `${data.ratings.average.toFixed(2)} ★` : '—' },
              { label: 'Ratings', value: data.ratings.count },
              { label: 'Complaints', value: data.complaints.count },
              { label: 'Still open', value: data.complaints.open },
              { label: 'Avg resolution', value: formatSeconds(data.complaints.resolution.averageSeconds), hint: data.complaints.resolution.count ? `p90 ${formatSeconds(data.complaints.resolution.p90Seconds)}` : undefined },
            ]} />
            <Section title="Average rating trend">
              <Chart
                kind="line"
                name="Average rating"
                domain={[0, 5]}
                format={(value) => `${value.toFixed(2)} ★`}
                data={data.ratings.trend.map((point) => ({ label: periodLabel(point.period, data.groupBy), value: point.average }))}
              />
            </Section>
            <div className="grid gap-5 lg:grid-cols-2">
              <Section title="Rating distribution">
                <RankedList rows={[...data.ratings.distribution].reverse().map((entry) => ({
                  key: String(entry.rating), label: `${entry.rating} ★`, value: entry.count,
                  share: data.ratings.count ? (entry.count / data.ratings.count) * 100 : 0,
                }))} />
              </Section>
              <Section title="Complaint categories">
                <RankedList rows={data.complaints.categories.map((entry) => ({
                  key: entry.category, label: entry.category, detail: `${entry.open} open · ${entry.resolved} resolved`, value: entry.count,
                  share: data.complaints.count ? (entry.count / data.complaints.count) * 100 : 0,
                }))} empty="No complaints." />
              </Section>
            </div>
          </>
        )}
      </ReportBody>
    </ReportCard>
  )
}
