import { ReceiptText, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { formatMoney } from '@/api/money'
import type { AdminOrderDetail } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Tip } from '@/components/ui/menu'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/controls'
import { Mono } from '@/components/domain/bits'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState, ErrorState } from '@/components/domain/States'
import { StatusBadge, humanize } from '@/components/domain/StatusBadge'
import { useScopedHref } from '@/components/shell/useScopedHref'
import { useAuth } from '@/lib/auth/auth'
import { can } from '@/lib/auth/permissions'
import { formatDateTime } from '@/lib/format'
import { RefundOrderDialog } from '../../components/RefundOrderDialog'
import { useAdminOrder } from '../../queries'

function person(nameParts: { firstName: string; lastName: string | null } | { name: string | null } | null | undefined) {
  if (!nameParts) return '—'
  if ('firstName' in nameParts) return [nameParts.firstName, nameParts.lastName].filter(Boolean).join(' ') || '—'
  return nameParts.name?.trim() || '—'
}

function RefundAction({ order, onRefund }: { order: AdminOrderDetail; onRefund: () => void }) {
  const hasPayment = order.payments.some((payment) => payment.status === 'SUCCESS' || payment.status === 'REFUNDED')
  const left = Number(order.refundableAmount ?? 0)
  const blocked = !hasPayment
    ? 'This order has no captured payment to refund.'
    : left <= 0 ? 'This order is already fully refunded.' : null
  const button = (
    <Button variant="secondary" size="sm" disabled={Boolean(blocked)} onClick={onRefund}>
      <RotateCcw /> Refund
    </Button>
  )
  return blocked ? <Tip content={blocked}><span>{button}</span></Tip> : button
}

export function OrderDetailPage() {
  const { orderId } = useParams()
  const scoped = useScopedHref()
  const { staff } = useAuth()
  const order = useAdminOrder(orderId)
  const data = order.data
  const [refunding, setRefunding] = useState(false)
  const canRefund = can(staff?.user.role, 'orders.refund')

  return (
    <>
      <PageHeader
        title={data ? data.orderNumber : 'Order'}
        crumbs={[{ label: 'Orders & payments' }, { label: 'Orders', to: '/orders' }, { label: orderId?.slice(0, 8) ?? '…' }]}
        meta={orderId ? <Mono className="text-muted-foreground">{orderId}</Mono> : undefined}
        actions={data && canRefund ? <RefundAction order={data} onRefund={() => setRefunding(true)} /> : undefined}
      />
      {data && canRefund && <RefundOrderDialog key={data.status} order={data} open={refunding} onOpenChange={setRefunding} />}
      {order.isLoading ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_280px]"><Skeleton className="h-72" /><Skeleton className="h-48" /></div>
      ) : order.isError ? (
        <div className="rounded-lg border bg-card"><ErrorState error={order.error} onRetry={() => void order.refetch()} /></div>
      ) : !data ? (
        <EmptyState icon={ReceiptText} title="Order not found" description="It may have been removed or is outside your branch scope." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
          <div className="grid gap-4">
            <Card>
              <CardHeader><CardTitle>Summary</CardTitle></CardHeader>
              <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Status</span><StatusBadge kind="order" value={data.status} /></div>
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Refund</span>{data.refundStatus === 'NONE' ? '—' : <StatusBadge kind="refund" value={data.refundStatus} />}</div>
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Placed</span><span>{formatDateTime(data.createdAt)}</span></div>
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Table</span><span>{data.diningSession?.table ? `Table ${data.diningSession.table.tableNumber}` : '—'}</span></div>
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Customer</span><span>{person(data.customer)}</span></div>
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Waiter</span><span>{person(data.waiter)}</span></div>
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Branch</span><span>{data.diningSession?.branch.name ?? '—'}</span></div>
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Bill</span>{data.bill ? <Link className="font-mono text-[13px] hover:underline" to={scoped(`/bills/${data.bill.id}`)}>{data.bill.billNumber}</Link> : <span>—</span>}</div>
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Channel</span><span>{data.paymentIntent?.channel ? humanize(data.paymentIntent.channel) : '—'}</span></div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Items</CardTitle></CardHeader>
              <CardContent>
                <ul className="divide-y rounded-md border">
                  {data.items.map((item) => (
                    <li key={item.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{item.itemName}{item.variantName ? ` · ${item.variantName}` : ''}</div>
                        <div className="text-xs text-muted-foreground">{item.quantity} × {formatMoney(item.unitPrice)}</div>
                      </div>
                      <StatusBadge kind="orderItem" value={item.status} />
                      <span className="tabular font-medium">{formatMoney(item.lineTotal)}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Money</CardTitle></CardHeader>
              <CardContent className="grid gap-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span className="tabular">{formatMoney(data.subtotalAmount)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Tax ({Number(data.taxPercentage)}%)</span><span className="tabular">{formatMoney(data.taxAmount)}</span></div>
                <div className="flex justify-between border-t pt-2 font-medium"><span>Total</span><span className="tabular">{formatMoney(data.totalAmount)}</span></div>
                {Number(data.refundedAmount) > 0 && (
                  <div className="flex justify-between text-danger"><span>Refunded</span><span className="tabular">{formatMoney(data.refundedAmount)}</span></div>
                )}
              </CardContent>
            </Card>

            {(data.refunds ?? []).length > 0 && (
              <Card>
                <CardHeader><CardTitle>Refunds</CardTitle></CardHeader>
                <CardContent>
                  <ul className="divide-y rounded-md border">
                    {data.refunds.map((entry) => (
                      <li key={entry.id} className="flex items-start gap-3 px-3 py-2 text-sm">
                        <div className="min-w-0 flex-1">
                          <div className="font-medium">{entry.reason}</div>
                          {entry.note && <div className="text-muted-foreground">{entry.note}</div>}
                          <div className="text-xs text-muted-foreground">
                            {person(entry.refundedBy)} · {formatDateTime(entry.createdAt)} · {Number(entry.percent)}%
                          </div>
                        </div>
                        <StatusBadge kind="refund" value={entry.kind} />
                        <span className="tabular font-medium">{formatMoney(entry.amount)}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader><CardTitle>Payments</CardTitle></CardHeader>
              <CardContent>
                {data.payments.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No captured payments yet.</p>
                ) : (
                  <ul className="divide-y rounded-md border">
                    {data.payments.map((payment) => (
                      <li key={payment.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                        <div className="min-w-0 flex-1">
                          <div className="font-medium">{payment.provider}</div>
                          <div className="truncate font-mono text-xs text-muted-foreground">{payment.providerReference}</div>
                        </div>
                        <StatusBadge kind="payment" value={payment.status} />
                        <span className="tabular">{formatMoney(payment.amount)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Feedback</CardTitle></CardHeader>
              <CardContent className="grid gap-3 text-sm">
                {data.rating ? (
                  <div>
                    <div className="font-medium">{data.rating.rating}/5</div>
                    <div className="text-muted-foreground">{data.rating.feedback?.trim() || 'No comment'}</div>
                  </div>
                ) : <p className="text-muted-foreground">No rating yet.</p>}
                {data.complaints.length > 0 && (
                  <ul className="divide-y rounded-md border">
                    {data.complaints.map((complaint) => (
                      <li key={complaint.id} className="px-3 py-2">
                        <Link className="font-medium hover:underline" to={scoped(`/complaints/${complaint.id}`)}>{humanize(complaint.category)}</Link>
                        <div className="text-xs text-muted-foreground">{humanize(complaint.status)} · {formatDateTime(complaint.createdAt)}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          <aside className="grid content-start gap-4">
            <Card>
              <CardHeader><CardTitle>Timeline</CardTitle></CardHeader>
              <CardContent className="grid gap-2 text-sm">
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Created</span><span>{formatDateTime(data.createdAt)}</span></div>
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Preparing</span><span>{formatDateTime(data.preparingStartedAt)}</span></div>
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Completed</span><span>{formatDateTime(data.completedAt)}</span></div>
                <div className="flex justify-between gap-3"><span className="text-muted-foreground">Cancelled</span><span>{formatDateTime(data.cancelledAt)}</span></div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Audit</CardTitle></CardHeader>
              <CardContent>
                {data.audit.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No audit events.</p>
                ) : (
                  <ul className="grid gap-2 text-xs">
                    {data.audit.map((entry) => (
                      <li key={entry.id} className="rounded-md border px-2 py-1.5">
                        <div className="font-mono">{entry.action}</div>
                        <div className="text-muted-foreground">{formatDateTime(entry.createdAt)}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </aside>
        </div>
      )}
    </>
  )
}
