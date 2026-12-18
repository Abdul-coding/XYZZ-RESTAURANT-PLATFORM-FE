import { lazy, Suspense } from 'react'
import {
  AlertTriangle, ArrowRight, ChefHat, IndianRupee, LayoutGrid, ListOrdered, MessageSquareWarning, ReceiptText, Star, TrendingUp,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { formatMoney } from '@/api/money'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Segmented, Skeleton } from '@/components/ui/controls'
import { AgeTimer, ageTone } from '@/components/domain/bits'
import { KpiCard } from '@/components/domain/KpiCard'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState, ErrorState, errorMessage } from '@/components/domain/States'
import { humanize } from '@/components/domain/StatusBadge'
import { useScopedHref } from '@/components/shell/useScopedHref'
import { useBranchScope } from '@/lib/branch'
import { formatRelative, minutesSince } from '@/lib/format'
import { cn } from '@/lib/utils'
import { stageOf, tableLabel, type BoardStage } from '../components/orders'
import {
  useAdminBills, useAdminComplaints, useAdminOverview, useAdminRefunds, useBranchWaiters, useSalesByItem,
} from '../queries'
import { useScopedLive } from '../useScopedLive'
import type { HourPoint } from './RevenueByHourChart'

const RevenueByHourChart = lazy(() => import('./RevenueByHourChart'))

const ranges = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
] as const

type Range = (typeof ranges)[number]['value']

const stageCopy: Record<BoardStage, { label: string; bar: string }> = {
  ORDER_PLACED: { label: 'Placed', bar: 'bg-info' },
  PREPARING: { label: 'Preparing', bar: 'bg-warning' },
  READY: { label: 'Ready to deliver', bar: 'bg-success' },
}

const channelOrder = ['ONLINE', 'PAY_AT_TABLE', 'WAITER_ASSISTED'] as const
const channelLabel: Record<string, string> = {
  ONLINE: 'Online',
  PAY_AT_TABLE: 'Pay at table',
  WAITER_ASSISTED: 'Assisted',
}

function startOfDay(date: Date) {
  const next = new Date(date)
  next.setHours(0, 0, 0, 0)
  return next
}

function endOfDay(date: Date) {
  const next = new Date(date)
  next.setHours(23, 59, 59, 999)
  return next
}

function rangeBounds(range: Range, now = new Date()) {
  if (range === 'yesterday') {
    const day = new Date(now)
    day.setDate(day.getDate() - 1)
    return { from: startOfDay(day).toISOString(), to: endOfDay(day).toISOString() }
  }
  if (range === '7d') {
    const from = startOfDay(now)
    from.setDate(from.getDate() - 6)
    return { from: from.toISOString(), to: endOfDay(now).toISOString() }
  }
  if (range === '30d') {
    const from = startOfDay(now)
    from.setDate(from.getDate() - 29)
    return { from: from.toISOString(), to: endOfDay(now).toISOString() }
  }
  return { from: startOfDay(now).toISOString(), to: endOfDay(now).toISOString() }
}

function personName(person: { firstName: string; lastName: string | null } | { name: string | null } | null | undefined) {
  if (!person) return null
  if ('firstName' in person) return [person.firstName, person.lastName].filter(Boolean).join(' ') || null
  return person.name
}

export function DashboardPage() {
  const [params, setParams] = useSearchParams()
  const range = (ranges.find((option) => option.value === params.get('range'))?.value ?? 'today') as Range
  const bounds = rangeBounds(range)
  const scoped = useScopedHref()
  const { branch, branchId, isAll, branches } = useBranchScope()
  const waiters = useBranchWaiters(branchId)
  const { orders, tables } = useScopedLive()
  const overview = useAdminOverview({ branchId, from: bounds.from, to: bounds.to })
  const bills = useAdminBills({ branchId, status: 'PAYMENT_PENDING', size: 5 })
  const topItems = useSalesByItem({ branchId, from: bounds.from, to: bounds.to, limit: 5 })
  const complaints = useAdminComplaints({ branchId, size: 5 })
  const refunds = useAdminRefunds({ branchId, from: bounds.from, to: bounds.to, size: 5 })

  const active = orders.data
  const byStage = (stage: BoardStage) => active.filter((order) => stageOf(order) === stage)
  const occupied = tables.data.filter((table) => table.status === 'OCCUPIED').length
  const delayed = active.filter((order) => ageTone(minutesSince(order.createdAt)) !== 'normal').length
  const oldest = [...active].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(0, 6)
  const liveValue = active.reduce((sum, order) => sum + Number(order.totalAmount), 0)

  const hourChart: HourPoint[] = (overview.data?.revenueByHour ?? []).map((row, index) => ({
    hour: row.hour,
    current: Number(row.revenue),
    previous: Number(overview.data?.previousRevenueByHour?.[index]?.revenue ?? 0),
  }))

  const channelTotal = (overview.data?.paymentChannels ?? []).reduce((sum, row) => sum + Number(row.amount), 0)
  const channels = channelOrder.map((channel) => {
    const match = overview.data?.paymentChannels.find((row) => row.channel === channel)
    const amount = Number(match?.amount ?? 0)
    return {
      channel,
      label: channelLabel[channel] ?? humanize(channel),
      count: match?.count ?? 0,
      amount,
      share: channelTotal > 0 ? amount / channelTotal : 0,
    }
  })

  const setRange = (value: Range) =>
    setParams((current) => {
      const next = new URLSearchParams(current)
      if (value === 'today') next.delete('range')
      else next.set('range', value)
      return next
    }, { replace: true })

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={isAll ? `What's happening across all ${branches.length} branches right now.` : `What's happening at ${branch?.name ?? 'this branch'} right now.`}
        actions={<Segmented value={range} onChange={setRange} options={ranges.map((option) => ({ ...option }))} />}
      />

      <section aria-label="Key metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <KpiCard
          label="Revenue"
          icon={IndianRupee}
          loading={overview.isLoading}
          value={overview.data ? formatMoney(overview.data.revenue.net) : undefined}
          hint={overview.data ? `${formatMoney(overview.data.revenue.gross)} gross · ${ranges.find((option) => option.value === range)?.label}` : undefined}
        />
        <KpiCard
          label="Orders"
          icon={ListOrdered}
          loading={overview.isLoading}
          value={overview.data?.orders}
          hint={ranges.find((option) => option.value === range)?.label}
          to="/orders"
        />
        <KpiCard
          label="Average order value"
          icon={TrendingUp}
          loading={overview.isLoading}
          value={overview.data ? formatMoney(overview.data.averageOrderValue) : undefined}
          hint="Gross ÷ orders"
        />
        <KpiCard
          label="Active tables"
          icon={LayoutGrid}
          loading={tables.isLoading}
          value={<>{occupied}<span className="text-base font-normal text-muted-foreground"> / {tables.data.length}</span></>}
          hint="Occupied right now"
          to="/live/floor"
        />
        <KpiCard
          label="Open complaints"
          icon={MessageSquareWarning}
          loading={overview.isLoading}
          value={overview.data?.openComplaints}
          hint="Needs attention"
          to="/complaints"
        />
        <KpiCard
          label="Average rating (7d)"
          icon={Star}
          loading={overview.isLoading}
          value={overview.data?.averageRating != null ? overview.data.averageRating.toFixed(1) : '—'}
          hint={overview.data ? `${overview.data.ratings} rating${overview.data.ratings === 1 ? '' : 's'}` : undefined}
          to="/ratings"
        />
      </section>

      {overview.isError && (
        <div className="mt-4 rounded-lg border border-danger/30 bg-danger-subtle/40 px-4 py-3 text-sm text-danger">
          Dashboard metrics failed to load: {errorMessage(overview.error)}
        </div>
      )}

      <section aria-label="Live" className="mt-6 grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-start justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                Live orders
                <span className="inline-flex items-center gap-1 text-xs font-normal text-success"><span className="size-1.5 animate-pulse rounded-full bg-success" /> live</span>
              </CardTitle>
              <CardDescription>Paid orders still in the kitchen or waiting to be delivered.</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm"><Link to={scoped('/live/orders')}>Open board <ArrowRight /></Link></Button>
          </CardHeader>
          <CardContent className="grid gap-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(Object.keys(stageCopy) as BoardStage[]).map((stage) => (
                <div key={stage} className="rounded-md border p-3">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className={cn('size-2 rounded-full', stageCopy[stage].bar)} /> {stageCopy[stage].label}
                  </div>
                  <div className="tabular mt-1 text-2xl font-semibold">{orders.isLoading ? <Skeleton className="h-8 w-10" /> : byStage(stage).length}</div>
                </div>
              ))}
              <div className="rounded-md border p-3">
                <div className="flex items-center gap-2 text-xs text-muted-foreground"><AlertTriangle className="size-3 text-warning" /> Delayed (15m+)</div>
                <div className={cn('tabular mt-1 text-2xl font-semibold', delayed > 0 && 'text-warning')}>{orders.isLoading ? <Skeleton className="h-8 w-10" /> : delayed}</div>
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
                <span>Oldest active orders</span>
                <span className="tabular">{formatMoney(liveValue)} in progress</span>
              </div>
              {orders.isLoading ? (
                <div className="grid gap-2">{[0, 1, 2].map((row) => <Skeleton key={row} className="h-10" />)}</div>
              ) : oldest.length === 0 ? (
                <div className="flex items-center gap-3 rounded-md border border-dashed px-4 py-6 text-sm text-muted-foreground">
                  <ChefHat className="size-4" /> Kitchen is clear. No active orders.
                </div>
              ) : (
                <ul className="divide-y rounded-md border">
                  {oldest.map((order) => (
                    <li key={order.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                      <span className="font-mono text-[12.5px] font-medium">{order.orderNumber}</span>
                      <span className="text-muted-foreground">{tableLabel(order)}</span>
                      <span className="text-muted-foreground">{order.items.reduce((sum, item) => sum + item.quantity, 0)} items</span>
                      <span className="ml-auto flex items-center gap-3">
                        <span className="tabular">{formatMoney(order.totalAmount)}</span>
                        <AgeTimer since={order.createdAt} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="grid min-w-0 content-start gap-4">
          <Card>
            <CardHeader className="flex-row items-start justify-between">
              <div>
                <CardTitle className="flex items-center gap-2"><ReceiptText className="size-4 text-muted-foreground" /> Payments to collect</CardTitle>
                <CardDescription>Pay-at-table bills waiting for collection.</CardDescription>
              </div>
              {bills.data && bills.data.total > 0 && (
                <span className="tabular text-xs text-muted-foreground">{bills.data.total}</span>
              )}
            </CardHeader>
            <CardContent>
              {bills.isLoading ? (
                <div className="grid gap-2">{[0, 1, 2].map((row) => <Skeleton key={row} className="h-10" />)}</div>
              ) : bills.isError ? (
                <ErrorState error={bills.error} onRetry={() => void bills.refetch()} className="py-6" />
              ) : (bills.data?.items.length ?? 0) === 0 ? (
                <EmptyState icon={ReceiptText} title="No payments to collect" description="Nothing waiting for collection right now." className="py-6" />
              ) : (
                <ul className="divide-y rounded-md border">
                  {bills.data!.items.map((bill) => (
                    <li key={bill.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                      <div className="min-w-0">
                        <div className="truncate font-medium">
                          {bill.diningSession?.table ? `Table ${bill.diningSession.table.tableNumber}` : 'Table —'}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {personName(bill.customer) ?? 'Guest'} · {humanize(bill.channel)}
                        </div>
                      </div>
                      <span className="ml-auto tabular font-medium">{formatMoney(bill.totalAmount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Waiters</CardTitle>
              <CardDescription>Idle, engaged, and offline.</CardDescription>
            </CardHeader>
            <CardContent>
              {isAll || !branchId ? (
                <p className="text-sm text-muted-foreground">Choose a branch to see waiter availability.</p>
              ) : waiters.isLoading ? (
                <Skeleton className="h-16 w-full" />
              ) : waiters.isError ? (
                <p className="text-sm text-danger">{waiters.error instanceof Error ? waiters.error.message : 'Could not load waiters'}</p>
              ) : (
                <dl className="grid grid-cols-3 gap-3">
                  {(['IDLE', 'ENGAGED', 'OFFLINE'] as const).map((status) => (
                    <div key={status}>
                      <dt className="text-xs text-muted-foreground">{status === 'IDLE' ? 'Idle' : status === 'ENGAGED' ? 'Engaged' : 'Offline'}</dt>
                      <dd className="tabular text-2xl font-semibold">{(waiters.data ?? []).filter((waiter) => waiter.waiterStatus === status).length}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </CardContent>
          </Card>
        </div>
      </section>

      <section aria-label="Trends" className="mt-6 grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Revenue by hour</CardTitle>
            <CardDescription>{ranges.find((option) => option.value === range)?.label} compared with the same period last week.</CardDescription>
          </CardHeader>
          <CardContent>
            {overview.isLoading ? (
              <Skeleton className="h-[220px] w-full" />
            ) : overview.isError ? (
              <ErrorState error={overview.error} onRetry={() => void overview.refetch()} className="py-8" />
            ) : hourChart.every((point) => point.current === 0 && point.previous === 0) ? (
              <EmptyState icon={IndianRupee} title="No revenue in this range" description="Paid orders will show up here by hour." className="py-8" />
            ) : (
              <Suspense fallback={<Skeleton className="h-[220px] w-full" />}>
                <RevenueByHourChart data={hourChart} />
              </Suspense>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Payment channels</CardTitle>
            <CardDescription>Online, pay at table, and assisted.</CardDescription>
          </CardHeader>
          <CardContent>
            {overview.isLoading ? (
              <div className="grid gap-3">{[0, 1, 2].map((row) => <Skeleton key={row} className="h-10" />)}</div>
            ) : overview.isError ? (
              <ErrorState error={overview.error} onRetry={() => void overview.refetch()} className="py-6" />
            ) : (
              <ul className="grid gap-3">
                {channels.map((channel) => (
                  <li key={channel.channel} className="grid gap-1.5">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span>{channel.label}</span>
                      <span className="tabular text-muted-foreground">{formatMoney(channel.amount)}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-info" style={{ width: `${Math.round(channel.share * 100)}%` }} />
                    </div>
                    <div className="text-xs text-muted-foreground">{channel.count} payment{channel.count === 1 ? '' : 's'}</div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>

      <section aria-label="Lists" className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex-row items-start justify-between">
            <CardTitle>Top items</CardTitle>
            <Button asChild variant="ghost" size="sm"><Link to={scoped('/reports')}>View all <ArrowRight /></Link></Button>
          </CardHeader>
          <CardContent>
            {topItems.isLoading ? (
              <div className="grid gap-2">{[0, 1, 2].map((row) => <Skeleton key={row} className="h-9" />)}</div>
            ) : topItems.isError ? (
              <ErrorState error={topItems.error} onRetry={() => void topItems.refetch()} className="py-6" />
            ) : (topItems.data?.length ?? 0) === 0 ? (
              <EmptyState icon={ListOrdered} title="No item sales yet" description="Top sellers for this range will appear here." className="py-6" />
            ) : (
              <ul className="divide-y rounded-md border">
                {topItems.data!.map((item, index) => (
                  <li key={`${item.menuItemId ?? item.itemName}-${index}`} className="flex items-center gap-3 px-3 py-2 text-sm">
                    <span className="tabular w-4 text-xs text-muted-foreground">{index + 1}</span>
                    <span className="min-w-0 flex-1 truncate font-medium">{item.itemName}</span>
                    <span className="tabular text-muted-foreground">{item.quantity}×</span>
                    <span className="tabular font-medium">{formatMoney(item.revenue)}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start justify-between">
            <CardTitle>Latest complaints</CardTitle>
            <Button asChild variant="ghost" size="sm"><Link to={scoped('/complaints')}>View all <ArrowRight /></Link></Button>
          </CardHeader>
          <CardContent>
            {complaints.isLoading ? (
              <div className="grid gap-2">{[0, 1, 2].map((row) => <Skeleton key={row} className="h-9" />)}</div>
            ) : complaints.isError ? (
              <ErrorState error={complaints.error} onRetry={() => void complaints.refetch()} className="py-6" />
            ) : (complaints.data?.items.length ?? 0) === 0 ? (
              <EmptyState icon={MessageSquareWarning} title="No complaints" description="Recent complaints will show up here." className="py-6" />
            ) : (
              <ul className="divide-y rounded-md border">
                {complaints.data!.items.map((complaint) => (
                  <li key={complaint.id} className="grid gap-0.5 px-3 py-2 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-medium">{humanize(complaint.category)}</span>
                      <span className="text-xs text-muted-foreground">{humanize(complaint.status)}</span>
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {complaint.order.orderNumber}
                      {complaint.order.diningSession?.table ? ` · Table ${complaint.order.diningSession.table.tableNumber}` : ''}
                      {' · '}
                      {formatRelative(complaint.createdAt)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start justify-between">
            <CardTitle>Latest refunds</CardTitle>
            <Button asChild variant="ghost" size="sm"><Link to={scoped('/refunds')}>View all <ArrowRight /></Link></Button>
          </CardHeader>
          <CardContent>
            {refunds.isLoading ? (
              <div className="grid gap-2">{[0, 1, 2].map((row) => <Skeleton key={row} className="h-9" />)}</div>
            ) : refunds.isError ? (
              <ErrorState error={refunds.error} onRetry={() => void refunds.refetch()} className="py-6" />
            ) : (refunds.data?.items.length ?? 0) === 0 ? (
              <EmptyState icon={IndianRupee} title="No refunds" description="Refunds issued in this range will appear here." className="py-6" />
            ) : (
              <ul className="divide-y rounded-md border">
                {refunds.data!.items.map((refund) => (
                  <li key={refund.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                    <div className="min-w-0">
                      <div className="font-mono text-[12.5px] font-medium">{refund.order?.orderNumber ?? '—'}</div>
                      <div className="truncate text-xs text-muted-foreground">
                        {formatRelative(refund.createdAt)} · {refund.reason}
                        {personName(refund.refundedBy) ? ` · ${personName(refund.refundedBy)}` : ''}
                      </div>
                    </div>
                    <span className="ml-auto tabular font-medium">{formatMoney(refund.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>
    </>
  )
}
