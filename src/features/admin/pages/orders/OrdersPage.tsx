import { useState } from 'react'
import { ReceiptText } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useScopedHref } from '@/components/shell/useScopedHref'
import type { AdminOrder } from '@/api/types'
import { formatMoney } from '@/api/money'
import { Select } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/controls'
import { DataTable, type DataTableColumn } from '@/components/domain/DataTable'
import {
  DateRangeCalendar,
  formatDayRangeLabel,
} from '@/components/domain/DateRangeCalendar'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState, ErrorState } from '@/components/domain/States'
import { StatusBadge, humanize } from '@/components/domain/StatusBadge'
import { formatDateTime } from '@/lib/format'
import { useBranchScope } from '@/lib/branch'
import { cn } from '@/lib/utils'
import { useAdminOrders } from '../../queries'

const presets = ['month', 'today', '7d', 'custom'] as const
type Preset = (typeof presets)[number]

const filters = ['cancelled', 'refunded', 'complaint'] as const
type Filter = (typeof filters)[number]

const statuses = ['ORDER_PLACED', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLED'] as const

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

function parseDay(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return Number.isNaN(date.getTime()) ? undefined : startOfDay(date)
}

function presetBounds(preset: Exclude<Preset, 'custom'>, now = new Date()) {
  const to = endOfDay(now)
  if (preset === 'today') {
    return { from: startOfDay(now).toISOString(), to: to.toISOString() }
  }
  if (preset === '7d') {
    const from = startOfDay(now)
    from.setDate(from.getDate() - 6)
    return { from: from.toISOString(), to: to.toISOString() }
  }
  const from = startOfDay(new Date(now.getFullYear(), now.getMonth(), 1))
  return { from: from.toISOString(), to: to.toISOString() }
}

function customBounds(fromKey: string, toKey: string) {
  const from = parseDay(fromKey)
  const to = parseDay(toKey)
  if (!from || !to) return null
  const start = from <= to ? from : to
  const end = from <= to ? to : from
  return { from: startOfDay(start).toISOString(), to: endOfDay(end).toISOString() }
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

const tabTriggerClass = '-mb-px border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[active=true]:border-primary data-[active=true]:text-foreground'

export function OrdersPage() {
  const navigate = useNavigate()
  const scoped = useScopedHref()
  const { branchId, isAll } = useBranchScope()
  const [params, setParams] = useSearchParams()
  const [calendarOpen, setCalendarOpen] = useState(false)

  const requested = params.get('range') as Preset
  const fromKey = params.get('from') ?? ''
  const toKey = params.get('to') ?? ''
  const customValid = Boolean(customBounds(fromKey, toKey))
  const range: Preset = presets.includes(requested)
    ? requested === 'custom' && !customValid ? 'month' : requested
    : 'month'

  const filter = filters.includes(params.get('filter') as Filter) ? params.get('filter') as Filter : ''
  const status = statuses.includes(params.get('status') as (typeof statuses)[number]) ? params.get('status')! : ''
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1)
  const size = [25, 50, 100].includes(Number(params.get('size'))) ? Number(params.get('size')) : 25

  const bounds = range === 'custom'
    ? customBounds(fromKey, toKey)!
    : presetBounds(range)

  const orders = useAdminOrders({
    branchId,
    ...bounds,
    status: filter === 'cancelled' ? 'CANCELLED' : status || undefined,
    page,
    size,
    refunded: filter === 'refunded',
    hasComplaint: filter === 'complaint',
    enabled: Boolean(branchId) || isAll,
  })

  const setPreset = (next: string) => {
    setParams((current) => {
      const paramsNext = new URLSearchParams(current)
      if (next === 'month') paramsNext.delete('range')
      else paramsNext.set('range', next)
      paramsNext.delete('from')
      paramsNext.delete('to')
      paramsNext.delete('page')
      return paramsNext
    })
  }

  const applyCustom = (nextFrom: string, nextTo: string) => {
    setParams((current) => {
      const paramsNext = new URLSearchParams(current)
      paramsNext.set('range', 'custom')
      paramsNext.set('from', nextFrom)
      paramsNext.set('to', nextTo)
      paramsNext.delete('page')
      return paramsNext
    })
  }

  const setFilter = (next: Filter | '') => {
    setParams((current) => {
      const paramsNext = new URLSearchParams(current)
      if (!next || params.get('filter') === next) paramsNext.delete('filter')
      else paramsNext.set('filter', next)
      if (next === 'cancelled') paramsNext.delete('status')
      paramsNext.delete('page')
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

  const customLabel = range === 'custom' && customValid
    ? formatDayRangeLabel(fromKey, toKey)
    : 'Custom'

  return (
    <>
      <PageHeader
        title="Orders"
        crumbs={[{ label: 'Orders & payments' }, { label: 'Orders' }]}
        description="Every order for the selected branch, with date presets and filters."
      />
      <div className="mb-3 flex items-end gap-1 border-b">
        <Tabs
          value={range === 'custom' ? 'none' : range}
          onValueChange={setPreset}
          className="min-w-0"
        >
          <TabsList className="border-b-0">
            <TabsTrigger value="today">Today</TabsTrigger>
            <TabsTrigger value="7d">Last 7 days</TabsTrigger>
            <TabsTrigger value="month">This Month</TabsTrigger>
          </TabsList>
        </Tabs>
        <DateRangeCalendar
          open={calendarOpen}
          onOpenChange={setCalendarOpen}
          fromKey={fromKey || undefined}
          toKey={toKey || undefined}
          onApply={applyCustom}
          trigger={(
            <button
              type="button"
              data-active={range === 'custom'}
              className={tabTriggerClass}
              aria-pressed={range === 'custom'}
              title="Pick a custom date range"
            >
              {customLabel}
            </button>
          )}
        />
      </div>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Order filters">
        {([
          ['cancelled', 'Cancelled'],
          ['refunded', 'Refunded'],
          ['complaint', 'Open complaint'],
        ] as const).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
            className={cn(
              'inline-flex h-8 items-center rounded-md border px-3 text-[13px] font-medium transition-colors',
              filter === value
                ? 'border-primary bg-primary/10 text-foreground'
                : 'border-border bg-card text-muted-foreground hover:text-foreground',
            )}
          >
            {label}
          </button>
        ))}
      </div>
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
          onRowClick={(order) => navigate(scoped(`/orders/${order.id}`))}
          searchPlaceholder="Search this page…"
          exportName="orders"
          toolbar={filter === 'cancelled' ? undefined : (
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
