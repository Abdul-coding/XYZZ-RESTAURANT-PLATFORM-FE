import { Loader2 } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { formatMoney } from '@/api/money'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/controls'
import { Select } from '@/components/ui/input'
import { Mono } from '@/components/domain/bits'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState, ErrorState, errorMessage } from '@/components/domain/States'
import { StatusBadge, humanize } from '@/components/domain/StatusBadge'
import { formatDateTime } from '@/lib/format'
import { useAdminComplaint, useUpdateComplaint } from '../../queries'

const statuses = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const

export function ComplaintDetailPage() {
  const { complaintId } = useParams()
  const complaint = useAdminComplaint(complaintId)
  const update = useUpdateComplaint()
  const data = complaint.data

  return (
    <>
      <PageHeader
        title={data ? humanize(data.category) : 'Complaint'}
        crumbs={[
          { label: 'Customers & feedback' },
          { label: 'Complaints', to: '/complaints' },
          { label: complaintId?.slice(0, 8) ?? '…' },
        ]}
        meta={complaintId ? <Mono className="text-muted-foreground">{complaintId}</Mono> : undefined}
      />

      {complaint.isLoading ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
          <Skeleton className="h-64" />
          <Skeleton className="h-40" />
        </div>
      ) : complaint.isError ? (
        <div className="rounded-lg border bg-card"><ErrorState error={complaint.error} onRetry={() => void complaint.refetch()} /></div>
      ) : !data ? (
        <EmptyState icon={Loader2} title="Complaint not found" description="It may have been removed or is outside your branch scope." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
          <div className="grid gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Description</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 text-sm">
                <p className="whitespace-pre-wrap">{data.description}</p>
                <div className="text-xs text-muted-foreground">Raised {formatDateTime(data.createdAt)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Order</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2 text-sm">
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Order</span><span className="font-mono text-xs">{data.order.orderNumber}</span></div>
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Total</span><span className="tabular">{formatMoney(data.order.totalAmount)}</span></div>
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Status</span><StatusBadge kind="order" value={data.order.status} /></div>
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Table</span><span>{data.order.diningSession?.table ? `Table ${data.order.diningSession.table.tableNumber}` : '—'}</span></div>
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Branch</span><span>{data.order.diningSession?.branch.name ?? '—'}</span></div>
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Customer</span><span>{data.order.customer?.name?.trim() || data.order.customer?.phone || '—'}</span></div>
              </CardContent>
            </Card>
          </div>
          <aside className="grid content-start gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Status</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3">
                <StatusBadge kind="complaint" value={data.status} />
                <Select
                  value={data.status}
                  disabled={update.isPending}
                  onChange={(event) => {
                    const status = event.target.value
                    update.mutate(
                      { id: data.id, status },
                      {
                        onSuccess: () => toast.success(`Marked ${humanize(status).toLowerCase()}`),
                        onError: (error) => toast.error(errorMessage(error)),
                      },
                    )
                  }}
                  aria-label="Update complaint status"
                >
                  {statuses.map((status) => <option key={status} value={status}>{humanize(status)}</option>)}
                </Select>
                {update.isPending && (
                  <p className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="size-3 animate-spin" /> Saving…</p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Resolution</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                Update status as you investigate. Refunds are issued from the order or refunds screens.
              </CardContent>
            </Card>
            <Button variant="secondary" onClick={() => void complaint.refetch()}>Refresh</Button>
          </aside>
        </div>
      )}
    </>
  )
}
