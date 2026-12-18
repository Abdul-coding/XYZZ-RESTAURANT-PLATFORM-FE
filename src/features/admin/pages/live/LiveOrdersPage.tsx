import type { ColumnDef } from '@tanstack/react-table'
import { AlertTriangle, ChefHat, Columns3, List, RefreshCw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { formatMoney } from '@/api/money'
import type { AdminOrder, Order } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Segmented, Skeleton, Switch } from '@/components/ui/controls'
import { Select } from '@/components/ui/input'
import { Tip } from '@/components/ui/menu'
import { AgeTimer, ageTone } from '@/components/domain/bits'
import { DataTable } from '@/components/domain/DataTable'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState, ErrorState } from '@/components/domain/States'
import { StatusBadge } from '@/components/domain/StatusBadge'
import { formatRelative, formatTime, minutesSince } from '@/lib/format'
import { cn } from '@/lib/utils'
import { itemProgress, OrderSheet, stageOf, tableLabel, type BoardStage } from '../../components/orders'
import { useRecentOrdersByStatus } from '../../queries'
import { useScopedLive } from '../../useScopedLive'

const columns: { stage: BoardStage | 'COMPLETED' | 'CANCELLED'; label: string; dot: string; recent?: boolean }[] = [
  { stage: 'ORDER_PLACED', label: 'Placed', dot: 'bg-info' },
  { stage: 'PREPARING', label: 'Preparing', dot: 'bg-warning' },
  { stage: 'READY', label: 'Ready to deliver', dot: 'bg-success' },
  { stage: 'COMPLETED', label: 'Completed · 30m', dot: 'bg-neutral', recent: true },
  { stage: 'CANCELLED', label: 'Cancelled · 30m', dot: 'bg-neutral', recent: true },
]

function RecentOrderCard({ order }: { order: AdminOrder }) {
  return (
    <div className="grid grid-cols-1 gap-1.5 rounded-md border bg-card p-3 text-left shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <span className="truncate font-mono text-[13px] font-semibold" title={order.orderNumber}>{order.orderNumber}</span>
        <StatusBadge kind="order" value={order.status} />
      </div>
      <div className="flex items-center justify-between text-[13px] text-muted-foreground">
        <span className="font-medium text-foreground">Table {order.tableNumber ?? '—'}</span>
        <span className="tabular">{formatMoney(order.totalAmount)}</span>
      </div>
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{order.itemCount} {order.itemCount === 1 ? 'item' : 'items'}{order.waiterName ? ` · ${order.waiterName}` : ''}</span>
        <span title={formatRelative(order.createdAt)}>{formatTime(order.createdAt)}</span>
      </div>
    </div>
  )
}

function OrderCard({ order, onOpen }: { order: Order; onOpen: () => void }) {
  const progress = itemProgress(order)
  const tone = ageTone(minutesSince(order.createdAt))
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'grid w-full grid-cols-1 gap-2.5 rounded-md border bg-card p-3 text-left shadow-xs transition-colors hover:border-foreground/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
        tone === 'warning' && 'border-l-[3px] border-l-warning',
        tone === 'critical' && 'border-l-[3px] border-l-danger',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <span className="truncate font-mono text-[13px] font-semibold" title={order.orderNumber}>{order.orderNumber}</span>
        <AgeTimer since={order.createdAt} />
      </div>
      <div className="flex items-center justify-between text-[13px] text-muted-foreground">
        <span className="font-medium text-foreground">Table {order.diningSession?.table?.tableNumber ?? '—'}</span>
        <span className="tabular">{formatMoney(order.totalAmount)}</span>
      </div>
      <ul className="grid gap-0.5 text-[13px]">
        {order.items.slice(0, 3).map((item) => (
          <li key={item.id} className="flex items-center gap-1.5 truncate">
            <span className="tabular text-muted-foreground">{item.quantity}×</span>
            <span className="truncate">{item.itemName}{item.variantName ? ` · ${item.variantName}` : ''}</span>
          </li>
        ))}
        {order.items.length > 3 && <li className="text-xs text-muted-foreground">+{order.items.length - 3} more</li>}
      </ul>
      <div className="flex items-center justify-between gap-2 border-t pt-2 text-xs">
        <div className="flex items-center gap-2">
          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-success" style={{ width: `${progress.total ? (progress.ready / progress.total) * 100 : 0}%` }} />
          </div>
          <span className="tabular text-muted-foreground">{progress.ready}/{progress.total} ready</span>
        </div>
        {!order.waiterId && <span className="text-warning">Unassigned</span>}
      </div>
    </button>
  )
}

export function LiveOrdersPage() {
  const [params, setParams] = useSearchParams()
  const view = params.get('view') === 'table' ? 'table' : 'board'
  const onlyDelayed = params.get('delayed') === '1'
  const tableFilter = params.get('table') ?? ''
  const { orders, branchIds } = useScopedLive()
  const completed = useRecentOrdersByStatus('COMPLETED', branchIds)
  const cancelledOrders = useRecentOrdersByStatus('CANCELLED', branchIds)
  const [selected, setSelected] = useState<Order | null>(null)

  const setParam = (key: string, value: string | null) =>
    setParams((current) => {
      const next = new URLSearchParams(current)
      if (value) next.set(key, value)
      else next.delete(key)
      return next
    }, { replace: true })

  const tableNumbers = useMemo(
    () => [...new Set(orders.data.map((order) => order.diningSession?.table?.tableNumber).filter((n): n is number => n !== undefined))].sort((a, b) => a - b),
    [orders.data],
  )

  const visible = useMemo(
    () =>
      orders.data
        .filter((order) => !onlyDelayed || ageTone(minutesSince(order.createdAt)) !== 'normal')
        .filter((order) => !tableFilter || String(order.diningSession?.table?.tableNumber) === tableFilter)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [orders.data, onlyDelayed, tableFilter],
  )

  const tableColumns = useMemo<ColumnDef<Order, unknown>[]>(() => [
    { accessorKey: 'orderNumber', header: 'Order', cell: ({ row }) => <span className="font-mono text-[12.5px] font-medium">{row.original.orderNumber}</span> },
    { id: 'table', header: 'Table', accessorFn: (order) => order.diningSession?.table?.tableNumber ?? 0, cell: ({ row }) => tableLabel(row.original) },
    { id: 'stage', header: 'Stage', accessorFn: stageOf, cell: ({ row }) => <StatusBadge kind="order" value={row.original.status} /> },
    { id: 'items', header: 'Items', accessorFn: (order) => itemProgress(order).ready, cell: ({ row }) => { const p = itemProgress(row.original); return <span className="tabular">{p.ready}/{p.total} ready</span> } },
    { accessorKey: 'createdAt', header: 'Placed', cell: ({ row }) => <span title={formatRelative(row.original.createdAt)}>{formatTime(row.original.createdAt)}</span> },
    { id: 'age', header: 'Age', accessorFn: (order) => minutesSince(order.createdAt), cell: ({ row }) => <AgeTimer since={row.original.createdAt} /> },
    { id: 'total', header: 'Total', accessorFn: (order) => Number(order.totalAmount), meta: { align: 'right' }, cell: ({ row }) => formatMoney(row.original.totalAmount) },
  ], [])

  const delayedCount = orders.data.filter((order) => ageTone(minutesSince(order.createdAt)) !== 'normal').length

  return (
    <>
      <PageHeader
        title="Live orders"
        crumbs={[{ label: 'Live operations' }, { label: 'Live orders' }]}
        description="Every paid order moving through the kitchen and out to tables. Refreshes every 10 seconds."
        meta={delayedCount > 0 ? <span className="inline-flex items-center gap-1 rounded-full bg-warning-subtle px-2 py-0.5 text-xs font-medium text-warning"><AlertTriangle className="size-3" /> {delayedCount} delayed</span> : undefined}
        actions={
          <>
            <Tip content="Refresh now">
              <Button variant="secondary" size="icon" onClick={() => { orders.refetch(); completed.refetch(); cancelledOrders.refetch() }} aria-label="Refresh"><RefreshCw /></Button>
            </Tip>
            <Segmented
              value={view}
              onChange={(value) => setParam('view', value === 'board' ? null : value)}
              options={[{ value: 'board', label: 'Board', icon: <Columns3 /> }, { value: 'table', label: 'Table', icon: <List /> }]}
            />
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
        <Select value={tableFilter} onChange={(event) => setParam('table', event.target.value || null)} className="h-8 w-40" aria-label="Filter by table">
          <option value="">All tables</option>
          {tableNumbers.map((number) => <option key={number} value={number}>Table {number}</option>)}
        </Select>
        <label className="flex items-center gap-2 text-muted-foreground">
          <Switch checked={onlyDelayed} onCheckedChange={(checked) => setParam('delayed', checked ? '1' : null)} aria-label="Only delayed" />
          Only delayed (15m+)
        </label>
      </div>

      {orders.isError ? (
        <div className="rounded-lg border bg-card"><ErrorState error={orders.error} onRetry={orders.refetch} /></div>
      ) : view === 'table' ? (
        <DataTable
          id="live-orders"
          data={visible}
          columns={tableColumns}
          loading={orders.isLoading}
          rowId={(order) => order.id}
          onRowClick={setSelected}
          searchPlaceholder="Search order number…"
          empty={<EmptyState icon={ChefHat} title="No active orders" description="New paid orders appear here automatically." />}
        />
      ) : (
        <div className="grid auto-cols-[minmax(248px,1fr)] grid-flow-col gap-3 overflow-x-auto pb-2">
          {columns.map((column) => {
            const recentQuery = column.stage === 'COMPLETED' ? completed : column.stage === 'CANCELLED' ? cancelledOrders : null
            const recent = (recentQuery?.data ?? [])
              .filter((order) => !tableFilter || String(order.tableNumber) === tableFilter)
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            const items = column.recent ? [] : visible.filter((order) => stageOf(order) === column.stage)
            const count = column.recent ? recent.length : items.length
            return (
              <section key={column.stage} aria-label={column.label} className="flex min-h-[320px] flex-col rounded-lg border bg-muted/40">
                <header className="flex items-center justify-between px-3 py-2.5">
                  <span className="flex items-center gap-2 text-[13px] font-medium"><span className={cn('size-2 rounded-full', column.dot)} />{column.label}</span>
                  <span className="tabular rounded bg-background px-1.5 text-xs text-muted-foreground">{count}</span>
                </header>
                <div className="grid grid-cols-1 content-start gap-2 px-2 pb-2">
                  {column.recent ? (
                    recentQuery?.isLoading ? (
                      <Skeleton className="h-24" />
                    ) : recentQuery?.isError ? (
                      <div className="rounded-md border border-dashed bg-background/60 px-3 py-6 text-center text-xs text-muted-foreground">Couldn't load {column.label.split(' ')[0].toLowerCase()} orders</div>
                    ) : recent.length === 0 ? (
                      <div className="rounded-md border border-dashed bg-background/60 px-3 py-6 text-center text-xs text-muted-foreground">No orders</div>
                    ) : (
                      recent.map((order) => <RecentOrderCard key={order.id} order={order} />)
                    )
                  ) : orders.isLoading ? (
                    [0, 1].map((row) => <Skeleton key={row} className="h-32" />)
                  ) : items.length === 0 ? (
                    <div className="rounded-md border border-dashed bg-background/60 px-3 py-6 text-center text-xs text-muted-foreground">No orders</div>
                  ) : (
                    items.map((order) => <OrderCard key={order.id} order={order} onOpen={() => setSelected(order)} />)
                  )}
                </div>
              </section>
            )
          })}
        </div>
      )}

      <OrderSheet order={selected} onOpenChange={(open) => !open && setSelected(null)} />
    </>
  )
}
