import { useState } from 'react'
import { FileClock } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import type { AuditLogEntry } from '@/api/types'
import {
  DateRangeCalendar,
  formatDayRangeLabel,
} from '@/components/domain/DateRangeCalendar'
import { DataTable, type DataTableColumn } from '@/components/domain/DataTable'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState, ErrorState } from '@/components/domain/States'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/controls'
import { formatDateTime } from '@/lib/format'
import { useBranchScope } from '@/lib/branch'
import { useAuditLogs } from '../../queries'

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

function actorLabel(actor: AuditLogEntry['actor']) {
  if (!actor) return 'System'
  return [actor.firstName, actor.lastName].filter(Boolean).join(' ') || actor.email || 'Staff'
}

const columns: DataTableColumn<AuditLogEntry>[] = [
  {
    accessorKey: 'createdAt',
    header: 'Time',
    cell: ({ row }) => formatDateTime(row.original.createdAt),
  },
  {
    id: 'actor',
    header: 'Actor',
    accessorFn: (row) => actorLabel(row.actor),
    cell: ({ row }) => actorLabel(row.original.actor),
  },
  {
    accessorKey: 'action',
    header: 'Action',
    cell: ({ row }) => <span className="font-mono text-xs">{row.original.action}</span>,
  },
  {
    id: 'resource',
    header: 'Resource',
    accessorFn: (row) => `${row.resourceType}:${row.resourceId}`,
    cell: ({ row }) => (
      <span className="font-mono text-xs">
        {row.original.resourceType}:{row.original.resourceId.slice(0, 8)}
      </span>
    ),
  },
  {
    id: 'ip',
    header: 'IP',
    accessorFn: (row) => row.ipAddress ?? '',
    cell: ({ row }) => row.original.ipAddress ?? <span className="text-muted-foreground">—</span>,
  },
  {
    id: 'metadata',
    header: 'Metadata',
    enableSorting: false,
    accessorFn: (row) => JSON.stringify(row.metadata ?? {}),
    cell: ({ row }) => row.original.metadata
      ? <span className="line-clamp-1 max-w-[28ch] font-mono text-[11px] text-muted-foreground">{JSON.stringify(row.original.metadata)}</span>
      : <span className="text-muted-foreground">—</span>,
  },
]

const tabTriggerClass = '-mb-px border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[active=true]:border-primary data-[active=true]:text-foreground'

export function AuditPage() {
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
  const action = params.get('action')?.trim() || undefined
  const resourceType = params.get('resourceType')?.trim() || undefined
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1)
  const size = [25, 50, 100].includes(Number(params.get('size'))) ? Number(params.get('size')) : 25
  const bounds = range === 'custom' ? customBounds(fromKey, toKey)! : presetBounds(range)

  const logs = useAuditLogs({
    branchId,
    ...bounds,
    action,
    resourceType,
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

  const setFilter = (key: 'action' | 'resourceType', value: string) => {
    setParams((current) => {
      const nextParams = new URLSearchParams(current)
      if (value.trim()) nextParams.set(key, value.trim())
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
        title="Audit log"
        crumbs={[{ label: 'Insights' }, { label: 'Audit log' }]}
        description="Immutable record of who did what, when, and from where."
      />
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
      {logs.isError ? (
        <div className="rounded-lg border bg-card"><ErrorState error={logs.error} onRetry={() => void logs.refetch()} /></div>
      ) : (
        <DataTable
          id="audit-logs"
          data={logs.data?.items ?? []}
          columns={columns}
          loading={logs.isLoading}
          total={logs.data?.total}
          rowId={(row) => row.id}
          searchPlaceholder="Search this page…"
          exportName="audit-logs"
          toolbar={(
            <div className="flex flex-wrap gap-2">
              <Input
                className="h-8 w-44"
                placeholder="Action"
                defaultValue={action ?? ''}
                onBlur={(event) => setFilter('action', event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') setFilter('action', (event.target as HTMLInputElement).value)
                }}
                aria-label="Filter by action"
              />
              <Input
                className="h-8 w-44"
                placeholder="Resource type"
                defaultValue={resourceType ?? ''}
                onBlur={(event) => setFilter('resourceType', event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') setFilter('resourceType', (event.target as HTMLInputElement).value)
                }}
                aria-label="Filter by resource type"
              />
            </div>
          )}
          empty={<EmptyState icon={FileClock} title="No audit events" description="Events in this range will appear here." />}
        />
      )}
    </>
  )
}
