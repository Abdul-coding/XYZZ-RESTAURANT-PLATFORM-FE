import { ChefHat, Clock, Flame, Hourglass, Timer } from 'lucide-react'
import { lazy, Suspense, useMemo } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/controls'
import { AgeTimer, ageTone } from '@/components/domain/bits'
import { KpiCard } from '@/components/domain/KpiCard'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState, ErrorState } from '@/components/domain/States'
import { StatusBadge } from '@/components/domain/StatusBadge'
import { formatDuration, formatSeconds, minutesSince } from '@/lib/format'
import { useNow } from '@/lib/hooks'
import { cn } from '@/lib/utils'
import { useAdminReport, useKitchenOrders } from '../../queries'
import { BranchRequired } from '../../components/BranchRequired'
import type { AgeBucket } from './AgeChart'

const AgeChart = lazy(() => import('./AgeChart'))

function Monitor({ branchId }: { branchId: string }) {
  const { data: orders = [], isLoading, isError, error, refetch } = useKitchenOrders(branchId)
  const now = useNow(15_000)
  const today = useMemo(() => {
    const from = new Date()
    from.setHours(0, 0, 0, 0)
    const to = new Date(from)
    to.setHours(23, 59, 59, 999)
    return { from: from.toISOString(), to: to.toISOString() }
  }, [])
  const service = useAdminReport('service-times', { branchId, ...today, tzOffset: -new Date().getTimezoneOffset() })
  const prep = service.data?.prep
  const sorted = [...orders].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const waiting = orders.filter((order) => order.status === 'ORDER_PLACED').length
  const preparing = orders.filter((order) => order.status === 'PREPARING').length
  const oldest = sorted[0] ? minutesSince(sorted[0].createdAt, now) : 0

  const buckets: AgeBucket[] = [
    { label: '0–5m', count: 0, tone: 'normal' },
    { label: '5–10m', count: 0, tone: 'normal' },
    { label: '10–15m', count: 0, tone: 'normal' },
    { label: '15–25m', count: 0, tone: 'warning' },
    { label: '25m+', count: 0, tone: 'critical' },
  ]
  for (const order of orders) {
    const age = minutesSince(order.createdAt, now)
    const index = age < 5 ? 0 : age < 10 ? 1 : age < 15 ? 2 : age < 25 ? 3 : 4
    buckets[index].count += 1
  }

  if (isError) return <div className="rounded-lg border bg-card"><ErrorState error={error} onRetry={() => void refetch()} /></div>

  return (
    <>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Waiting to start" icon={Hourglass} loading={isLoading} value={waiting} hint="Placed, not yet started" />
        <KpiCard label="Preparing" icon={Flame} loading={isLoading} value={preparing} hint="Being cooked now" />
        <KpiCard label="Oldest ticket" icon={Clock} loading={isLoading} value={orders.length ? formatDuration(oldest) : '—'} hint={orders.length ? sorted[0].orderNumber : 'No open tickets'} />
        <KpiCard
          label="Average prep time"
          icon={Timer}
          loading={service.isLoading}
          value={service.isError ? '—' : formatSeconds(prep?.averageSeconds)}
          hint={service.isError ? "Couldn't load prep times" : prep?.count ? `Today, ${prep.count} ${prep.count === 1 ? 'order' : 'orders'} · p90 ${formatSeconds(prep.p90Seconds)}` : 'No finished prep today'}
        />
      </section>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Ticket age</CardTitle>
          <CardDescription>Open tickets by time since the order was placed. Amber at 15 minutes, red at 25.</CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<Skeleton className="h-[180px]" />}>
            {isLoading ? <Skeleton className="h-[180px]" /> : <AgeChart data={buckets} />}
          </Suspense>
        </CardContent>
      </Card>

      <h2 className="mb-3 mt-8 text-sm font-semibold">Tickets <span className="font-normal text-muted-foreground">· first come, first served</span></h2>
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((row) => <Skeleton key={row} className="h-48" />)}</div>
      ) : sorted.length === 0 ? (
        <div className="rounded-lg border bg-card"><EmptyState icon={ChefHat} title="No open tickets" description="The kitchen queue is empty." /></div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {sorted.map((order, index) => {
            const tone = ageTone(minutesSince(order.createdAt, now))
            return (
              <article
                key={order.id}
                className={cn(
                  'flex flex-col overflow-hidden rounded-lg border bg-card shadow-xs',
                  tone === 'warning' && 'border-warning/50',
                  tone === 'critical' && 'border-danger/50',
                )}
              >
                <header className={cn('flex items-center justify-between gap-2 border-b px-3 py-2', tone === 'critical' ? 'bg-danger-subtle' : tone === 'warning' ? 'bg-warning-subtle' : 'bg-muted/50')}>
                  <div className="flex items-center gap-2">
                    <span className="tabular flex size-5 items-center justify-center rounded bg-background text-[11px] font-semibold">{index + 1}</span>
                    <span className="font-mono text-[13px] font-semibold">{order.orderNumber}</span>
                  </div>
                  <AgeTimer since={order.createdAt} />
                </header>
                <div className="flex items-center justify-between px-3 pt-2 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">Table {order.diningSession?.table?.tableNumber ?? '—'}</span>
                  <StatusBadge kind="order" value={order.status} />
                </div>
                <ul className="grid gap-1.5 p-3 text-sm">
                  {order.items.map((item) => (
                    <li key={item.id} className="flex items-start justify-between gap-2">
                      <span>
                        <span className="tabular font-semibold">{item.quantity}×</span> {item.itemName}
                        {item.variantName && <span className="block pl-5 text-xs text-muted-foreground">{item.variantName}</span>}
                      </span>
                      <StatusBadge kind="orderItem" value={item.status} />
                    </li>
                  ))}
                </ul>
              </article>
            )
          })}
        </div>
      )}
    </>
  )
}

export function KitchenMonitorPage() {
  return (
    <>
      <PageHeader
        title="Kitchen monitor"
        crumbs={[{ label: 'Live operations' }, { label: 'Kitchen monitor' }]}
        description="A read-only view of the chef's queue, to spot bottlenecks. Refreshes every 10 seconds."
      />
      <BranchRequired what="the kitchen monitor">{(branchId) => <Monitor branchId={branchId} />}</BranchRequired>
    </>
  )
}
