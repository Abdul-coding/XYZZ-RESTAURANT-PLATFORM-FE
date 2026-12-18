import { formatMoney } from '../../api/money'
import type { SessionBill } from '../../api/types'
import { cn } from '@/lib/utils'

/** Totals for the whole visit. Lines that are zero are left out, except the bill total and what was paid. */
export function BillSummary({ bill }: { bill: SessionBill }) {
  const { amounts } = bill
  const lines = [
    { label: 'Orders', value: amounts.ordersTotal, show: Number(amounts.ordersTotal) !== Number(amounts.billTotal) },
    { label: 'Kept after cancellation', value: amounts.keptAfterCancellation },
    { label: 'Refunds on served orders', value: amounts.adjustments, minus: true },
    { label: 'Bill total', value: amounts.billTotal, show: true, strong: true },
    { label: 'Paid', value: amounts.paid, show: true },
    { label: 'Refunded', value: amounts.refunded },
    { label: 'Refund due to you', value: amounts.refundDue, tone: 'text-warning' },
    { label: 'To pay the waiter', value: amounts.amountDue, tone: 'text-warning' },
  ].filter((line) => line.show ?? Number(line.value) > 0)

  return (
    <section aria-label="Bill" className="space-y-2 rounded-2xl border bg-card p-4 text-sm tabular">
      <div className="flex items-baseline justify-between gap-3 pb-1">
        <h2 className="text-[15px] font-semibold">{bill.billNumber ?? 'Your bill'}</h2>
        <span className="text-[13px] text-muted-foreground">{bill.orders.length} {bill.orders.length === 1 ? 'order' : 'orders'}</span>
      </div>
      {lines.map((line) => (
        <div
          key={line.label}
          className={cn('flex justify-between gap-3', line.strong ? 'border-t border-dashed pt-2 text-base font-bold' : line.tone ?? 'text-muted-foreground', line.tone && 'font-medium')}
        >
          <span>{line.label}</span>
          <span>{line.minus ? '− ' : ''}{formatMoney(line.value)}</span>
        </div>
      ))}
    </section>
  )
}
