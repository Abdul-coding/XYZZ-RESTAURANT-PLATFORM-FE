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
import { PendingEndpoint } from '@/components/domain/States'
import { useScopedHref } from '@/components/shell/useScopedHref'
import { useBranchScope } from '@/lib/branch'
import { minutesSince } from '@/lib/format'
import { cn } from '@/lib/utils'
import { stageOf, tableLabel, type BoardStage } from '../components/orders'
import { useScopedLive } from '../useScopedLive'
import { useBranchWaiters } from '../queries'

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

export function DashboardPage() {
  const [params, setParams] = useSearchParams()
  const range = (ranges.find((option) => option.value === params.get('range'))?.value ?? 'today') as Range
  const scoped = useScopedHref()
  const { branch, branchId, isAll, branches } = useBranchScope()
  const waiters = useBranchWaiters(branchId)
  const { orders, tables } = useScopedLive()

  const active = orders.data
  const byStage = (stage: BoardStage) => active.filter((order) => stageOf(order) === stage)
  const occupied = tables.data.filter((table) => table.status === 'OCCUPIED').length
  const delayed = active.filter((order) => ageTone(minutesSince(order.createdAt)) !== 'normal').length
  const oldest = [...active].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(0, 6)
  const liveValue = active.reduce((sum, order) => sum + Number(order.totalAmount), 0)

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
        <KpiCard label="Revenue" icon={IndianRupee} pending="GET /admin/reports/overview" />
        <KpiCard label="Orders" icon={ListOrdered} pending="GET /admin/reports/overview" />
        <KpiCard label="Average order value" icon={TrendingUp} pending="GET /admin/reports/overview" />
        <KpiCard
          label="Active tables"
          icon={LayoutGrid}
          loading={tables.isLoading}
          value={<>{occupied}<span className="text-base font-normal text-muted-foreground"> / {tables.data.length}</span></>}
          hint="Occupied right now"
          to="/live/floor"
        />
        <KpiCard label="Open complaints" icon={MessageSquareWarning} pending="GET /admin/complaints" />
        <KpiCard label="Average rating (7d)" icon={Star} pending="GET /admin/ratings" />
      </section>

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
                <CardTitle className="flex items-center gap-2"><ReceiptText className="size-4 text-muted-foreground" /> Pending bills</CardTitle>
                <CardDescription>Pay-at-table bills waiting for collection.</CardDescription>
              </div>
            </CardHeader>
            <CardContent><PendingEndpoint compact routes={[{ method: 'GET', path: '/admin/bills?status=PAYMENT_PENDING' }]} description="Bills waiting for a waiter will appear here." /></CardContent>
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
          <CardContent><PendingEndpoint compact routes={[{ method: 'GET', path: '/admin/reports/overview?branchId&from&to' }]} /></CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Payment channels</CardTitle>
            <CardDescription>Online, pay at table, and assisted.</CardDescription>
          </CardHeader>
          <CardContent><PendingEndpoint compact routes={[{ method: 'GET', path: '/admin/reports/overview' }]} /></CardContent>
        </Card>
      </section>

      <section aria-label="Lists" className="mt-6 grid gap-4 lg:grid-cols-3">
        {[
          { title: 'Top items', route: '/admin/reports/sales-by-item', to: '/reports' },
          { title: 'Latest complaints', route: '/admin/complaints', to: '/complaints' },
          { title: 'Latest refunds', route: '/admin/refunds', to: '/refunds' },
        ].map((list) => (
          <Card key={list.title}>
            <CardHeader className="flex-row items-start justify-between">
              <CardTitle>{list.title}</CardTitle>
              <Button asChild variant="ghost" size="sm"><Link to={scoped(list.to)}>View all <ArrowRight /></Link></Button>
            </CardHeader>
            <CardContent><PendingEndpoint compact routes={[{ method: 'GET', path: list.route }]} description="Will populate once the endpoint is available." /></CardContent>
          </Card>
        ))}
      </section>
    </>
  )
}
