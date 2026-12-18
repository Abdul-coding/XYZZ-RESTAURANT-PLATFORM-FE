import { useState } from 'react'
import { HandCoins, IndianRupee, ReceiptText } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import type { AdminTip } from '@/api/types'
import { formatMoney } from '@/api/money'
import {
  DateRangeCalendar,
  formatDayRangeLabel,
} from '@/components/domain/DateRangeCalendar'
import { DataTable, type DataTableColumn } from '@/components/domain/DataTable'
import { KpiCard } from '@/components/domain/KpiCard'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState, ErrorState } from '@/components/domain/States'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/controls'
import { formatDateTime } from '@/lib/format'
import { useBranchScope } from '@/lib/branch'
import { useAdminTips } from '../../queries'

const presets = ['month', 'today', '7d', 'custom'] as const
type Preset = (typeof presets)[number]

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

function waiterName(waiter: AdminTip['waiter']) {
  return [waiter.firstName, waiter.lastName].filter(Boolean).join(' ') || '—'
}

const columns: DataTableColumn<AdminTip>[] = [
  {
    accessorKey: 'createdAt',
    header: 'Date',
    cell: ({ row }) => formatDateTime(row.original.createdAt),
  },
  {
    id: 'order',
    header: 'Order #',
    accessorFn: (row) => row.order.orderNumber,
    cell: ({ row }) => <span className="font-mono text-xs">{row.original.order.orderNumber}</span>,
  },
  {
    id: 'waiter',
    header: 'Waiter',
    accessorFn: (row) => waiterName(row.waiter),
    cell: ({ row }) => waiterName(row.original.waiter),
  },
  {
    accessorKey: 'amount',
    header: 'Amount',
    cell: ({ row }) => <span className="tabular">{formatMoney(row.original.amount)}</span>,
    meta: { align: 'right' },
  },
]

const tabTriggerClass = '-mb-px border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[active=true]:border-primary data-[active=true]:text-foreground'

export function TipsPage() {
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
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1)
  const size = [25, 50, 100].includes(Number(params.get('size'))) ? Number(params.get('size')) : 25
  const bounds = range === 'custom' ? customBounds(fromKey, toKey)! : presetBounds(range)

  const tips = useAdminTips({
    branchId,
    ...bounds,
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

  const customLabel = range === 'custom' && customValid
    ? formatDayRangeLabel(fromKey, toKey)
    : 'Custom'

  return (
    <>
      <PageHeader
        title="Tips"
        crumbs={[{ label: 'Customers & feedback' }, { label: 'Tips' }]}
        description="Tips per waiter for a period, with individual tips linked to their orders."
      />
      <section aria-label="Tip metrics" className="mb-4 grid gap-4 sm:grid-cols-3">
        <KpiCard
          label="Total tips"
          icon={HandCoins}
          loading={tips.isLoading}
          value={tips.data ? formatMoney(tips.data.summary.totalAmount) : undefined}
          hint="Selected range"
        />
        <KpiCard
          label="Average tip"
          icon={IndianRupee}
          loading={tips.isLoading}
          value={tips.data ? formatMoney(tips.data.summary.averageAmount) : undefined}
          hint="Per tipped order"
        />
        <KpiCard
          label="Tipped orders"
          icon={ReceiptText}
          loading={tips.isLoading}
          value={tips.data?.total ?? 0}
          hint="In selected range"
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
      {tips.isError ? (
        <div className="rounded-lg border bg-card"><ErrorState error={tips.error} onRetry={() => void tips.refetch()} /></div>
      ) : (
        <DataTable
          id="tips"
          data={tips.data?.items ?? []}
          columns={columns}
          loading={tips.isLoading}
          total={tips.data?.total}
          rowId={(row) => row.id}
          searchPlaceholder="Search this page…"
          exportName="tips"
          empty={<EmptyState icon={HandCoins} title="No tips" description="Tips in this range will appear here." />}
        />
      )}
    </>
  )
}
