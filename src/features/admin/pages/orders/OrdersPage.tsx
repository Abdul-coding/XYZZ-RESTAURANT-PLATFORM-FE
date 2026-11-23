import { ReceiptText } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import type { AdminOrder } from '@/api/types'
import { formatMoney } from '@/api/money'
import { Select } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/controls'
import { DataTable, type DataTableColumn } from '@/components/domain/DataTable'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState, ErrorState } from '@/components/domain/States'
import { StatusBadge, humanize } from '@/components/domain/StatusBadge'
import { formatDateTime } from '@/lib/format'
import { useBranchScope } from '@/lib/branch'
import { useAdminOrders } from '../../queries'

const views = ['today', 'cancelled', 'refunded', 'complaint'] as const
type View = (typeof views)[number]

const statuses = ['ORDER_PLACED', 'PREPARING', 'COMPLETED', 'CANCELLED'] as const

function startOfDay(date: Date) {
  const next = new Date(date)
  next.setHours(0, 0, 0, 0)
  return next.toISOString()
}

function endOfDay(date: Date) {
  const next = new Date(date)
  next.setHours(23, 59, 59, 999)
  return next.toISOString()
}

function startOfWeek(date: Date) {
  const next = new Date(date)
  const day = next.getDay()
  next.setDate(next.getDate() - (day === 0 ? 6 : day - 1))
  next.setHours(0, 0, 0, 0)
  return next.toISOString()
}

const columns: DataTableColumn<AdminOrder>[] = [
  { accessorKey: 'orderNumber', header: 'Order #', cell: ({ row }) => <span className="font-mono text-xs">{row.original.orderNumber}</span> },
  { accessorKey: 'createdAt', header: 'Date / time', cell: ({ row }) => formatDateTime(row.original.createdAt) },
  { id: 'table', header: 'Table', accessorFn: (order) => order.tableNumber ?? '', cell: ({ row }) => row.original.tableNumber ?? '—' },
  { id: 'customer', header: 'Customer', accessorFn: (order) => order.customerName ?? '', cell: ({ row }) => row.original.customerName ?? '—' },
  { id: 'waiter', header: 'Waiter', accessorFn: (order) => order.waiterName ?? '', cell: ({ row }) => row.original.waiterName ?? '—' },
  { id: 'channel', header: 'Channel', accessorFn: (order) => order.channel ?? '', cell: ({ row }) => row.original.channel ? humanize(row.original.channel) : '—' },
  { accessorKey: 'itemCount', header: 'Items', cell: ({ row }) => <span className="tabular">{row.original.itemCount}</span> },
  { accessorKey: 'totalAmount', header: 'Total', cell: ({ row }) => <span className="tabular">{formatMoney(row.original.totalAmount)}</span> },
  { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge kind="order" value={row.original.status} /> },
  { accessorKey: 'refundStatus', header: 'Refund', cell: ({ row }) => row.original.refundStatus === 'NONE' ? <span className="text-muted-foreground">—</span> : <StatusBadge kind="refund" value={row.original.refundStatus} /> },
]

export function OrdersPage() {
  const { branchId, isAll } = useBranchScope()
  const [params, setParams] = useSearchParams()
  const view = views.includes(params.get('view') as View) ? params.get('view') as View : 'today'
  const status = statuses.includes(params.get('status') as (typeof statuses)[number]) ? params.get('status')! : ''
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1)
  const size = [25, 50, 100].includes(Number(params.get('size'))) ? Number(params.get('size')) : 25
  const now = new Date()
  const range = view === 'refunded'
    ? { from: startOfWeek(now), to: endOfDay(now) }
    : view === 'complaint'
      ? {}
      : { from: startOfDay(now), to: endOfDay(now) }

  const orders = useAdminOrders({
    branchId,
    ...range,
    status: view === 'cancelled' ? 'CANCELLED' : status || undefined,
    page,
    size,
    refunded: view === 'refunded',
    hasComplaint: view === 'complaint',
    enabled: Boolean(branchId) || isAll,
  })

  const setView = (next: string) => {
    setParams((current) => {
      const paramsNext = new URLSearchParams(current)
      if (next === 'today') paramsNext.delete('view')
      else paramsNext.set('view', next)
      paramsNext.delete('page')
      if (next === 'cancelled') paramsNext.delete('status')
      return paramsNext
    })
  }

  const setStatus = (value: string) => {
    setParams((current) => {
      const paramsNext = new URLSearchParams(current)
      if (value) paramsNext.set('status', value)
      else paramsNext.delete('status')
      paramsNext.delete('page')
      return paramsNext
    })
  }

  return (
    <>
      <PageHeader
        title="Orders"
        crumbs={[{ label: 'Orders & payments' }, { label: 'Orders' }]}
        description="Every order across the branch, with filters and CSV export."
      />
      <Tabs value={view} onValueChange={setView} className="mb-4">
        <TabsList>
          <TabsTrigger value="today">Today</TabsTrigger>
          <TabsTrigger value="cancelled">Cancelled today</TabsTrigger>
          <TabsTrigger value="refunded">Refunded this week</TabsTrigger>
          <TabsTrigger value="complaint">Has open complaint</TabsTrigger>
        </TabsList>
      </Tabs>
      {orders.isError ? (
        <div className="rounded-lg border bg-card"><ErrorState error={orders.error} onRetry={() => void orders.refetch()} /></div>
      ) : (
        <DataTable
          id="orders"
          data={orders.data?.items ?? []}
          columns={columns}
          loading={orders.isLoading}
          total={orders.data?.total}
          rowId={(order) => order.id}
          searchPlaceholder="Search this page…"
          exportName="orders"
          toolbar={view === 'cancelled' ? undefined : (
            <Select value={status} onChange={(event) => setStatus(event.target.value)} className="h-8 w-40" aria-label="Filter by status">
              <option value="">Any status</option>
              {statuses.map((option) => <option key={option} value={option}>{humanize(option)}</option>)}
            </Select>
          )}
          empty={<EmptyState icon={ReceiptText} title="No orders in this view" description="Orders for the selected branch and dates will show up here." />}
        />
      )}
    </>
  )
}
