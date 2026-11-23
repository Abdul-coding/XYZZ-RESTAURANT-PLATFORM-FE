import { BarChart3, Clock, CreditCard, MessageSquareHeart, PieChart, RotateCcw, UserRound, UsersRound } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { PageHeader } from '@/components/domain/PageHeader'

const reports = [
  { key: 'sales-summary', title: 'Sales summary', description: 'Gross, refunds, net, tax collected, orders, and AOV by day, week, or month.', icon: BarChart3 },
  { key: 'sales-by-item', title: 'Sales by item & category', description: 'Quantity, revenue, and share for every item and category.', icon: PieChart },
  { key: 'payments', title: 'Payments', description: 'By channel and collection method, with cash vs card per waiter.', icon: CreditCard },
  { key: 'refunds', title: 'Refunds & cancellations', description: 'Count, amount, and reasons, broken down by staff member.', icon: RotateCcw },
  { key: 'service-times', title: 'Service times', description: 'Bill wait, time to start, prep, and delivery: averages and 90th percentile.', icon: Clock },
  { key: 'staff-performance', title: 'Staff performance', description: 'Orders served, bills collected, delivery time, tips, and ratings per waiter.', icon: UserRound },
  { key: 'customers', title: 'Customer insights', description: 'New vs returning, visits per customer, and top customers by spend.', icon: UsersRound },
  { key: 'feedback', title: 'Feedback', description: 'Rating trend, complaint categories, and resolution time.', icon: MessageSquareHeart },
]

export function ReportsPage() {
  return (
    <>
      <PageHeader
        title="Reports"
        crumbs={[{ label: 'Insights' }, { label: 'Reports' }]}
        description="Each report has a date range, branch filter, chart, table, and CSV export. Aggregation happens on the server."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {reports.map((report) => (
          <Card key={report.key} className="flex flex-col gap-3 p-4">
            <div className="flex items-start justify-between">
              <div className="flex size-9 items-center justify-center rounded-md bg-primary-subtle text-primary"><report.icon className="size-4" /></div>
              <Badge tone="outline">Pending API</Badge>
            </div>
            <div>
              <h2 className="text-sm font-semibold">{report.title}</h2>
              <p className="mt-1 text-[13px] text-muted-foreground">{report.description}</p>
            </div>
            <code className="mt-auto truncate rounded bg-muted px-2 py-1 font-mono text-[11px] text-muted-foreground">GET /admin/reports/{report.key}</code>
          </Card>
        ))}
      </div>
    </>
  )
}
