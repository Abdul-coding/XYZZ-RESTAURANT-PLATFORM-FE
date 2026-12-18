import { ReceiptText } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { formatMoney } from '@/api/money'
import { EmptyState, ErrorState } from '@/components/domain/States'
import { PageHeader } from '@/components/domain/PageHeader'
import { StatusBadge } from '@/components/domain/StatusBadge'
import { useScopedHref } from '@/components/shell/useScopedHref'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/controls'
import { formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useSessionBill } from '../../queries'

/** One visit's consolidated bill: every order, its payments, and the calculated totals. */
export function SessionBillPage() {
  const { billId } = useParams()
  const scoped = useScopedHref()
  const query = useSessionBill(billId)
  const bill = query.data
  const amounts = bill?.amounts
  const totals = amounts ? [
    { label: 'Orders', value: amounts.ordersTotal, show: true },
    { label: 'Kept after cancellation', value: amounts.keptAfterCancellation },
    { label: 'Refunds on active orders', value: amounts.adjustments, minus: true },
    { label: 'Bill total', value: amounts.billTotal, show: true, strong: true },
    { label: 'Paid', value: amounts.paid, show: true },
    { label: 'Refunded', value: amounts.refunded },
    { label: 'Refund due', value: amounts.refundDue, warn: true },
    { label: 'To collect at the table', value: amounts.amountDue, warn: true },
  ].filter((line) => line.show || Number(line.value) > 0) : []

  return (
    <>
      <PageHeader
        title={bill?.billNumber ?? 'Bill'}
        crumbs={[{ label: 'Orders & payments' }, { label: 'Orders', to: '/orders' }, { label: bill?.billNumber ?? '…' }]}
        meta={bill ? <StatusBadge kind="session" value={bill.session.status} /> : undefined}
        description={bill ? `${bill.branch.name}${bill.table ? ` · Table ${bill.table.tableNumber}` : ''} · opened ${formatDateTime(bill.session.startedAt)}` : undefined}
      />
      {query.isLoading ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]"><Skeleton className="h-72" /><Skeleton className="h-48" /></div>
      ) : query.isError ? (
        <div className="rounded-lg border bg-card"><ErrorState error={query.error} onRetry={() => void query.refetch()} /></div>
      ) : !bill ? (
        <EmptyState icon={ReceiptText} title="Bill not found" description="It may be outside your branch." />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[1fr_320px]">
          <div className="grid gap-4">
            {bill.orders.map((order) => (
              <Card key={order.id}>
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center gap-2">
                    <Link className="font-mono text-[13px] hover:underline" to={scoped(`/orders/${order.id}`)}>{order.orderNumber}</Link>
                    <StatusBadge kind="order" value={order.status} />
                    {order.refundStatus !== 'NONE' && <StatusBadge kind="refund" value={order.refundStatus} />}
                    <span className="ml-auto tabular">{formatMoney(order.totalAmount)}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-2 text-sm">
                  <ul className="divide-y rounded-md border">
                    {order.items.map((item) => (
                      <li key={item.id} className="flex justify-between gap-3 px-3 py-2">
                        <span className="min-w-0 truncate">{item.quantity} × {item.itemName}{item.variantName ? ` · ${item.variantName}` : ''}</span>
                        <span className="tabular">{formatMoney(item.lineTotal)}</span>
                      </li>
                    ))}
                  </ul>
                  {Number(order.taxAmount) > 0 && (
                    <div className="flex justify-between gap-3 text-muted-foreground"><span>Tax</span><span className="tabular">{formatMoney(order.taxAmount ?? 0)}</span></div>
                  )}
                  {order.payments.map((payment) => (
                    <div key={payment.id} className="flex items-center justify-between gap-3 text-muted-foreground">
                      <span>{payment.provider}{payment.paidAt ? ` · ${formatDateTime(payment.paidAt)}` : ''}</span>
                      <span className="tabular">
                        {formatMoney(payment.amount)} paid{Number(payment.refundedAmount) > 0 ? ` · ${formatMoney(payment.refundedAmount)} refunded` : ''}
                      </span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
          </div>
          <Card>
            <CardHeader><CardTitle>Bill</CardTitle></CardHeader>
            <CardContent className="grid gap-2 text-sm">
              <div className="flex justify-between gap-3 pb-1">
                <span className="text-muted-foreground">Customer</span>
                {bill.customer
                  ? <Link className="hover:underline" to={scoped(`/customers/${bill.customer.id}`)}>{bill.customer.name || bill.customer.phone || bill.customer.email}</Link>
                  : <span>—</span>}
              </div>
              {totals.map((line) => (
                <div key={line.label} className={cn('flex justify-between gap-3', line.strong && 'border-t pt-2 font-medium', line.warn && 'font-medium text-warning')}>
                  <span className={cn(!line.strong && !line.warn && 'text-muted-foreground')}>{line.label}</span>
                  <span className="tabular">{line.minus ? '− ' : ''}{formatMoney(line.value)}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </>
  )
}
