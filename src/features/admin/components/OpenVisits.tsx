import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { formatMoney } from '@/api/money'
import type { OpenVisit, RestaurantTable } from '@/api/types'
import { AgeTimer } from '@/components/domain/bits'
import { errorMessage } from '@/components/domain/States'
import { useScopedHref } from '@/components/shell/useScopedHref'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/controls'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useCloseVisit, useOpenVisits } from '../queries'

function guestName(visit: OpenVisit) {
  return visit.customer?.name || visit.customer?.phone || visit.customer?.email || 'Browsing, no details yet'
}

/** Every open visit at one table, with its bill and the manager's "Close visit". */
export function OpenVisits({ table }: { table: RestaurantTable }) {
  const scoped = useScopedHref()
  const visits = useOpenVisits(table.branchId, table.id)
  const close = useCloseVisit()
  const [closing, setClosing] = useState<OpenVisit | null>(null)
  const ready = closing?.orders.filter((order) => order.status === 'READY') ?? []

  return (
    <section>
      <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">Open visits</h3>
      {visits.isLoading ? <Skeleton className="h-16" /> : visits.isError ? (
        <p className="rounded-md border border-danger/20 bg-danger-subtle px-3 py-2 text-sm text-danger" role="alert">{errorMessage(visits.error)}</p>
      ) : !visits.data?.length ? (
        <p className="rounded-md border border-dashed px-3 py-4 text-sm text-muted-foreground">Nobody has an open visit at this table.</p>
      ) : (
        <ul className="divide-y rounded-md border">
          {visits.data.map((visit) => (
            <li key={visit.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{guestName(visit)}</div>
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                  {visit.bill
                    ? <Link className="font-mono hover:underline" to={scoped(`/bills/${visit.bill.id}`)}>{visit.bill.billNumber}</Link>
                    : <span>No orders yet</span>}
                  {visit.bill && <span className="tabular">{formatMoney(visit.amounts.billTotal)}</span>}
                  {Number(visit.amounts.amountDue) > 0 && <span className="tabular text-warning">{formatMoney(visit.amounts.amountDue)} to collect</span>}
                  {Number(visit.amounts.refundDue) > 0 && <span className="tabular text-warning">{formatMoney(visit.amounts.refundDue)} refund due</span>}
                </div>
              </div>
              <AgeTimer since={visit.startedAt} />
              <Button variant="secondary" size="sm" onClick={() => setClosing(visit)}>Close visit</Button>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={Boolean(closing)} onOpenChange={(open) => !open && setClosing(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Close this visit?</DialogTitle>
            <DialogDescription>
              {closing && `${guestName(closing)} at table ${table.tableNumber} can still see their bill, but cannot order again without a new scan.`}
            </DialogDescription>
          </DialogHeader>
          {ready.length > 0 && (
            <div className="rounded-md border border-warning/30 bg-warning-subtle px-3 py-2 text-sm">
              <p className="font-medium">These ready orders will be marked as delivered:</p>
              <ul className="mt-1 font-mono text-xs">{ready.map((order) => <li key={order.id}>{order.orderNumber}</li>)}</ul>
            </div>
          )}
          <DialogFooter>
            <Button variant="secondary" onClick={() => setClosing(null)}>Keep open</Button>
            <Button
              disabled={close.isPending}
              onClick={() => closing && close.mutate(closing.id, {
                onSuccess: () => { toast.success('Visit closed'); setClosing(null) },
                onError: (error) => toast.error(errorMessage(error)),
              })}
            >
              Close visit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
