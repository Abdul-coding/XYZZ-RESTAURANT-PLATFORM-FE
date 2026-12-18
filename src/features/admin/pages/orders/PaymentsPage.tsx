import { useState } from 'react'
import { CreditCard, HandCoins, IndianRupee } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import type { AdminPayment } from '@/api/types'
import { formatMoney } from '@/api/money'
import {
  DateRangeCalendar,
  formatDayRangeLabel,
} from '@/components/domain/DateRangeCalendar'
import { DataTable, type DataTableColumn } from '@/components/domain/DataTable'
import { KpiCard } from '@/components/domain/KpiCard'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState, ErrorState } from '@/components/domain/States'
import { StatusBadge, humanize } from '@/components/domain/StatusBadge'
import { Select } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/controls'
import { formatDateTime } from '@/lib/format'
import { useBranchScope } from '@/lib/branch'
import { useAdminPayments } from '../../queries'

const presets = ['month', 'today', '7d', 'custom'] as const
type Preset = (typeof presets)[number]
const methods = ['CASH', 'CARD', 'UPI'] as const
const statuses = ['SUCCESS', 'PENDING', 'FAILED', 'REFUNDED'] as const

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
  if (preset === 'today') return { from: startOfDay(now).toISOString(), to: to.toISOString() }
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

const columns: DataTableColumn<AdminPayment>[] = [
  {
    id: 'paidAt',
    header: 'Paid at',
    accessorFn: (row) => row.paidAt ?? row.createdAt,
    cell: ({ row }) => formatDateTime(row.original.paidAt ?? row.original.createdAt),
  },
  {
    id: 'order',
    header: 'Order #',
    accessorFn: (row) => row.order.orderNumber,
    cell: ({ row }) => <span className="font-mono text-xs">{row.original.order.orderNumber}</span>,
  },
  {
    accessorKey: 'provider',
    header: 'Provider',
    cell: ({ row }) => row.original.provider || '—',
  },
  {
    id: 'method',
    header: 'Method',
    accessorFn: (row) => row.method ?? row.channel ?? '',
    cell: ({ row }) => row.original.method
      ? humanize(row.original.method)
      : row.original.channel
        ? humanize(row.original.channel)
        : <span className="text-muted-foreground">—</span>,
  },
  {
    accessorKey: 'providerReference',
    header: 'Reference',
    cell: ({ row }) => <span className="font-mono text-xs">{row.original.providerReference}</span>,
  },
  {
    accessorKey: 'amount',
    header: 'Amount',
    cell: ({ row }) => <span className="tabular">{formatMoney(row.original.amount)}</span>,
    meta: { align: 'right' },
  },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => <StatusBadge kind="payment" value={row.original.status} />,
  },
  {
    id: 'refunded',
    header: 'Refunded',
    accessorFn: (row) => Number(row.refundedAmount),
    cell: ({ row }) => Number(row.original.refundedAmount) > 0
      ? <span className="tabular">{formatMoney(row.original.refundedAmount)}</span>
      : <span className="text-muted-foreground">—</span>,
    meta: { align: 'right' },
  },
]

const tabTriggerClass = '-mb-px border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[active=true]:border-primary data-[active=true]:text-foreground'

export function PaymentsPage() {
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
  const status = statuses.includes(params.get('status') as (typeof statuses)[number]) ? params.get('status')! : ''
  const method = methods.includes(params.get('method') as (typeof methods)[number]) ? params.get('method')! : ''
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1)
  const size = [25, 50, 100].includes(Number(params.get('size'))) ? Number(params.get('size')) : 25
  const bounds = range === 'custom' ? customBounds(fromKey, toKey)! : presetBounds(range)

  const payments = useAdminPayments({
    branchId,
    ...bounds,
    status: status || undefined,
    method: method || undefined,
    page,
    size,
    enabled: Boolean(branchId) || isAll,
  })

  const setPreset = (next: string) => {
    setParams((current) => {
      const nextParams = new URLSearchParams(current)
      if (next === 'month') nextParams.delete('range')
      else nextParams.set('range', next)
      nextParams.delete('from')
      nextParams.delete('to')
      nextParams.delete('page')
      return nextParams
    })
  }

  const applyCustom = (nextFrom: string, nextTo: string) => {
    setParams((current) => {
      const nextParams = new URLSearchParams(current)
      nextParams.set('range', 'custom')
      nextParams.set('from', nextFrom)
      nextParams.set('to', nextTo)
      nextParams.delete('page')
      return nextParams
    })
  }

  const setFilter = (key: 'status' | 'method', value: string) => {
    setParams((current) => {
      const nextParams = new URLSearchParams(current)
      if (value) nextParams.set(key, value)
      else nextParams.delete(key)
      nextParams.delete('page')
      return nextParams
    })
  }

  const customLabel = range === 'custom' && customValid
    ? formatDayRangeLabel(fromKey, toKey)
    : 'Custom'

  return (
    <>
      <PageHeader
        title="Payments"
        crumbs={[{ label: 'Orders & payments' }, { label: 'Payments' }]}
        description="Every captured payment with provider, method, and refund details."
      />
      <section aria-label="Payment metrics" className="mb-4 grid gap-4 sm:grid-cols-3">
        <KpiCard
          label="Collected"
          icon={IndianRupee}
          loading={payments.isLoading}
          value={payments.data ? formatMoney(payments.data.summary.collected) : undefined}
          hint="Success + refunded gross"
        />
        <KpiCard
          label="Cash"
          icon={HandCoins}
          loading={payments.isLoading}
          value={payments.data ? formatMoney(payments.data.summary.cash) : undefined}
          hint="Collected as cash"
        />
        <KpiCard
          label="Card & online"
          icon={CreditCard}
          loading={payments.isLoading}
          value={payments.data ? formatMoney(payments.data.summary.cardAndOnline) : undefined}
          hint="Card, UPI, and online"
        />
      </section>
      <div className="mb-3 flex items-end gap-1 border-b">
        <Tabs value={range === 'custom' ? 'none' : range} onValueChange={setPreset} className="min-w-0">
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
      {payments.isError ? (
        <div className="rounded-lg border bg-card"><ErrorState error={payments.error} onRetry={() => void payments.refetch()} /></div>
      ) : (
        <DataTable
          id="payments"
          data={payments.data?.items ?? []}
          columns={columns}
          loading={payments.isLoading}
          total={payments.data?.total}
          rowId={(row) => row.id}
          searchPlaceholder="Search this page…"
          exportName="payments"
          toolbar={(
            <div className="flex flex-wrap gap-2">
              <Select value={status} onChange={(event) => setFilter('status', event.target.value)} className="h-8 w-36" aria-label="Filter by status">
                <option value="">Any status</option>
                {statuses.map((option) => <option key={option} value={option}>{humanize(option)}</option>)}
              </Select>
              <Select value={method} onChange={(event) => setFilter('method', event.target.value)} className="h-8 w-36" aria-label="Filter by method">
                <option value="">Any method</option>
                {methods.map((option) => <option key={option} value={option}>{humanize(option)}</option>)}
              </Select>
            </div>
          )}
          empty={<EmptyState icon={CreditCard} title="No payments" description="Captured payments in this range will appear here." />}
        />
      )}
    </>
  )
}
