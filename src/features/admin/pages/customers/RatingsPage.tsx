import { useState } from 'react'
import { MessageSquareWarning, Star, Users } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import type { AdminRating } from '@/api/types'
import {
  DateRangeCalendar,
  formatDayRangeLabel,
} from '@/components/domain/DateRangeCalendar'
import { DataTable, type DataTableColumn } from '@/components/domain/DataTable'
import { KpiCard } from '@/components/domain/KpiCard'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState, ErrorState } from '@/components/domain/States'
import { Select } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/controls'
import { formatDateTime } from '@/lib/format'
import { useBranchScope } from '@/lib/branch'
import { useAdminRatings } from '../../queries'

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

function staffName(person: AdminRating['order']['waiter']) {
  if (!person) return null
  return [person.firstName, person.lastName].filter(Boolean).join(' ') || null
}

const columns: DataTableColumn<AdminRating>[] = [
  {
    accessorKey: 'rating',
    header: 'Rating',
    cell: ({ row }) => <span className="tabular font-medium">{row.original.rating}/5</span>,
  },
  {
    id: 'comment',
    header: 'Comment',
    accessorFn: (row) => row.feedback ?? '',
    cell: ({ row }) => row.original.feedback?.trim()
      || <span className="text-muted-foreground">—</span>,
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
    accessorFn: (row) => staffName(row.order.waiter) ?? '',
    cell: ({ row }) => staffName(row.original.order.waiter) ?? <span className="text-muted-foreground">—</span>,
  },
  {
    accessorKey: 'createdAt',
    header: 'Date',
    cell: ({ row }) => formatDateTime(row.original.createdAt),
  },
]

const tabTriggerClass = '-mb-px border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[active=true]:border-primary data-[active=true]:text-foreground'

export function RatingsPage() {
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
  const ratingFilter = [1, 2, 3, 4, 5].includes(Number(params.get('rating'))) ? Number(params.get('rating')) : undefined
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1)
  const size = [25, 50, 100].includes(Number(params.get('size'))) ? Number(params.get('size')) : 25
  const bounds = range === 'custom' ? customBounds(fromKey, toKey)! : presetBounds(range)

  const ratings = useAdminRatings({
    branchId,
    ...bounds,
    rating: ratingFilter,
    page,
    size,
    enabled: Boolean(branchId) || isAll,
  })

  const low = (ratings.data?.distribution ?? [])
    .filter((entry) => entry.rating <= 2)
    .reduce((sum, entry) => sum + entry.count, 0)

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
        title="Ratings"
        crumbs={[{ label: 'Customers & feedback' }, { label: 'Ratings' }]}
        description="Post-meal ratings with distribution and trend."
      />
      <section aria-label="Rating metrics" className="mb-4 grid gap-4 sm:grid-cols-3">
        <KpiCard
          label="Average rating"
          icon={Star}
          loading={ratings.isLoading}
          value={ratings.data?.average != null ? ratings.data.average.toFixed(1) : '—'}
          hint="Selected range"
        />
        <KpiCard label="Ratings" icon={Users} loading={ratings.isLoading} value={ratings.data?.total ?? 0} hint="Selected range" />
        <KpiCard label="Low (1–2)" icon={MessageSquareWarning} loading={ratings.isLoading} value={low} hint="Needs follow-up" />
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
      {ratings.isError ? (
        <div className="rounded-lg border bg-card"><ErrorState error={ratings.error} onRetry={() => void ratings.refetch()} /></div>
      ) : (
        <DataTable
          id="ratings"
          data={ratings.data?.items ?? []}
          columns={columns}
          loading={ratings.isLoading}
          total={ratings.data?.total}
          rowId={(row) => row.id}
          searchPlaceholder="Search this page…"
          exportName="ratings"
          toolbar={(
            <Select
              value={ratingFilter ?? ''}
              onChange={(event) => {
                setParams((current) => {
                  const next = new URLSearchParams(current)
                  if (event.target.value) next.set('rating', event.target.value)
                  else next.delete('rating')
                  next.delete('page')
                  return next
                })
              }}
              className="h-8 w-36"
              aria-label="Filter by rating"
            >
              <option value="">Any rating</option>
              {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} star{value === 1 ? '' : 's'}</option>)}
            </Select>
          )}
          empty={<EmptyState icon={Star} title="No ratings" description="Customer ratings in this range will appear here." />}
        />
      )}
    </>
  )
}
