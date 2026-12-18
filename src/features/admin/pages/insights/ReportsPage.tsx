import { BarChart3, Clock, CreditCard, MessageSquareHeart, PieChart, RotateCcw, UserRound, UsersRound } from 'lucide-react'
import { useMemo, type ComponentType } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Card } from '@/components/ui/card'
import { Segmented } from '@/components/ui/controls'
import { PageHeader } from '@/components/domain/PageHeader'
import { useBranchScope } from '@/lib/branch'
import { cn } from '@/lib/utils'
import {
  CustomerInsightsReportView, FeedbackReportView, PaymentsReportView, RefundsReportView, SalesByItemReportView,
  SalesSummaryReportView, ServiceTimesReportView, StaffPerformanceReportView, type ReportScope,
} from './reports/ReportViews'

const reports: {
  key: string
  title: string
  description: string
  icon: typeof BarChart3
  view: ComponentType<{ scope: ReportScope }>
}[] = [
  { key: 'sales-summary', title: 'Sales summary', description: 'Gross, refunds, net, tax collected, orders, and AOV by day, week, or month.', icon: BarChart3, view: SalesSummaryReportView },
  { key: 'sales-by-item', title: 'Sales by item & category', description: 'Quantity, revenue, and share for every item and category.', icon: PieChart, view: SalesByItemReportView },
  { key: 'payments', title: 'Payments', description: 'By channel and collection method, with cash vs card per waiter.', icon: CreditCard, view: PaymentsReportView },
  { key: 'refunds', title: 'Refunds & cancellations', description: 'Count, amount, and reasons, broken down by staff member.', icon: RotateCcw, view: RefundsReportView },
  { key: 'service-times', title: 'Service times', description: 'Bill wait, time to start, prep, and delivery: averages and 90th percentile.', icon: Clock, view: ServiceTimesReportView },
  { key: 'staff-performance', title: 'Staff performance', description: 'Orders served, bills collected, delivery time, tips, and ratings per waiter.', icon: UserRound, view: StaffPerformanceReportView },
  { key: 'customers', title: 'Customer insights', description: 'New vs returning, visits per customer, and top customers by spend.', icon: UsersRound, view: CustomerInsightsReportView },
  { key: 'feedback', title: 'Feedback', description: 'Rating trend, complaint categories, and resolution time.', icon: MessageSquareHeart, view: FeedbackReportView },
]

type RangeKey = 'today' | '7d' | 'month' | '30d' | '90d'

const ranges: { value: RangeKey; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: '7 days' },
  { value: 'month', label: 'This month' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
]

/** Local-time bounds for a preset, from the start of its first day to the end of today. */
function rangeBounds(range: RangeKey, now = new Date()) {
  const from = new Date(now)
  if (range === 'month') from.setDate(1)
  else if (range === '7d') from.setDate(now.getDate() - 6)
  else if (range === '30d') from.setDate(now.getDate() - 29)
  else if (range === '90d') from.setDate(now.getDate() - 89)
  from.setHours(0, 0, 0, 0)
  const to = new Date(now)
  to.setHours(23, 59, 59, 999)
  return { from: from.toISOString(), to: to.toISOString() }
}

export function ReportsPage() {
  const { branchId, isAll } = useBranchScope()
  const [params, setParams] = useSearchParams()
  const selected = reports.find((report) => report.key === params.get('report')) ?? reports[0]
  const range = ranges.find((option) => option.value === params.get('range'))?.value ?? 'month'
  const bounds = useMemo(() => rangeBounds(range), [range])
  const scope: ReportScope = {
    branchId,
    from: bounds.from,
    to: bounds.to,
    tzOffset: -new Date().getTimezoneOffset(),
    enabled: Boolean(branchId) || isAll,
  }

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    next.set(key, value)
    setParams(next, { replace: true })
  }

  const View = selected.view

  return (
    <>
      <PageHeader
        title="Reports"
        crumbs={[{ label: 'Insights' }, { label: 'Reports' }]}
        description="Pick a report to open it for the selected branch and date range."
        actions={<Segmented value={range} onChange={(value) => update('range', value)} options={ranges} />}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {reports.map((report) => {
          const active = report.key === selected.key
          return (
            <button
              key={report.key}
              type="button"
              aria-pressed={active}
              onClick={() => update('report', report.key)}
              className="rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              <Card className={cn('flex h-full flex-col gap-3 p-4 transition-colors hover:border-foreground/20', active && 'border-primary ring-1 ring-primary')}>
                <div className="flex size-9 items-center justify-center rounded-md bg-primary-subtle text-primary"><report.icon className="size-4" /></div>
                <div>
                  <h2 className="text-sm font-semibold">{report.title}</h2>
                  <p className="mt-1 text-[13px] text-muted-foreground">{report.description}</p>
                </div>
              </Card>
            </button>
          )
        })}
      </div>
      <div className="mt-6">
        <View key={selected.key} scope={scope} />
      </div>
    </>
  )
}
