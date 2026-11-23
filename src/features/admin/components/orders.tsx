import { Ban, Loader2, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { formatMoney } from '@/api/money'
import { STAFF_CANCEL_REASONS } from '@/api/restaurant'
import type { Order } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Dialog, DialogDescription, DialogTitle, SheetBody, SheetContent, SheetFooter, SheetHeader } from '@/components/ui/dialog'
import { Field, Select, Textarea } from '@/components/ui/input'
import { Tip } from '@/components/ui/menu'
import { AgeTimer, KeyValueList, Mono } from '@/components/domain/bits'
import { errorMessage } from '@/components/domain/States'
import { StatusBadge } from '@/components/domain/StatusBadge'
import { useAuth } from '@/lib/auth/auth'
import { can } from '@/lib/auth/permissions'
import { formatDateTime, formatTime } from '@/lib/format'
import { useAdminCancelOrder } from '../queries'

export type BoardStage = 'ORDER_PLACED' | 'PREPARING' | 'READY'

export function stageOf(order: Order): BoardStage {
  if (order.status === 'ORDER_PLACED') return 'ORDER_PLACED'
  return order.items.some((item) => item.status === 'READY') ? 'READY' : 'PREPARING'
}

export function itemProgress(order: Order) {
  const total = order.items.length
  const ready = order.items.filter((item) => item.status === 'READY' || item.status === 'DELIVERED').length
  const delivered = order.items.filter((item) => item.status === 'DELIVERED').length
  return { total, ready, delivered }
}

export function tableLabel(order: Order) {
  const number = order.diningSession?.table?.tableNumber
  return number === undefined ? '—' : `T${number}`
}

export function OrderSheet({ order, onOpenChange }: { order: Order | null; onOpenChange: (open: boolean) => void }) {
  const { staff } = useAuth()
  const cancel = useAdminCancelOrder()
  const [confirming, setConfirming] = useState(false)
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const canCancel = can(staff?.user.role, 'orders.cancel')
  const delivered = order?.items.some((item) => item.status === 'DELIVERED') ?? false
  const noteRequired = reason === 'Other'
  const reasonReady = Boolean(reason) && (!noteRequired || note.trim().length > 0)

  const close = (open: boolean) => {
    if (!open) {
      setConfirming(false)
      setReason('')
      setNote('')
    }
    onOpenChange(open)
  }

  return (
    <Dialog open={Boolean(order)} onOpenChange={close}>
      <SheetContent className="max-w-lg">
        {order && (
          <>
            <SheetHeader>
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="font-mono text-base">{order.orderNumber}</DialogTitle>
                <StatusBadge kind="order" value={order.status} />
                <AgeTimer since={order.createdAt} />
              </div>
              <DialogDescription>
                Table {order.diningSession?.table?.tableNumber ?? '—'} · placed {formatDateTime(order.createdAt)}
              </DialogDescription>
            </SheetHeader>
            <SheetBody className="grid gap-6">
              <section>
                <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">Items</h3>
                <div className="overflow-hidden rounded-md border">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50 text-xs text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium">Item</th>
                        <th className="px-3 py-2 text-right font-medium">Qty</th>
                        <th className="px-3 py-2 text-right font-medium">Total</th>
                        <th className="px-3 py-2 text-left font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {order.items.map((item) => (
                        <tr key={item.id} className="border-t">
                          <td className="px-3 py-2">
                            <div className="font-medium">{item.itemName}</div>
                            {item.variantName && <div className="text-xs text-muted-foreground">{item.variantName}</div>}
                            {(item.readyAt || item.deliveredAt) && (
                              <div className="text-xs text-muted-foreground">
                                {item.readyAt && `Ready ${formatTime(item.readyAt)}`}
                                {item.deliveredAt && ` · Delivered ${formatTime(item.deliveredAt)}`}
                              </div>
                            )}
                          </td>
                          <td className="tabular px-3 py-2 text-right">{item.quantity}</td>
                          <td className="tabular px-3 py-2 text-right">{formatMoney(item.lineTotal)}</td>
                          <td className="px-3 py-2"><StatusBadge kind="orderItem" value={item.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
              <section>
                <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">Money</h3>
                <dl className="grid gap-1.5 text-sm">
                  {order.subtotalAmount !== undefined && (
                    <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd className="tabular">{formatMoney(order.subtotalAmount)}</dd></div>
                  )}
                  {order.taxAmount !== undefined && (
                    <div className="flex justify-between"><dt className="text-muted-foreground">Tax{order.taxPercentage !== undefined ? ` (${Number(order.taxPercentage)}%)` : ''}</dt><dd className="tabular">{formatMoney(order.taxAmount)}</dd></div>
                  )}
                  <div className="flex justify-between border-t pt-1.5 font-medium"><dt>Total</dt><dd className="tabular">{formatMoney(order.totalAmount)}</dd></div>
                </dl>
              </section>
              <section>
                <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">Details</h3>
                <KeyValueList
                  items={[
                    { label: 'Order ID', value: <Mono>{order.id}</Mono> },
                    { label: 'Waiter', value: order.waiterId ? <Mono>{order.waiterId.slice(0, 8)}</Mono> : <span className="text-warning">Unassigned</span> },
                    { label: 'Preparing since', value: formatDateTime(order.preparingStartedAt) },
                  ]}
                />
              </section>
            </SheetBody>
            <SheetFooter className="flex-col items-stretch gap-3 sm:flex-col sm:justify-start">
              {confirming && canCancel && !delivered && (
                <div className="grid w-full gap-3 rounded-md border border-warning/30 bg-warning-subtle p-3 text-left">
                  <p className="text-sm">Cancelling does not refund the payment. Refund stays a separate action.</p>
                  <Field label="Reason" htmlFor="cancel-reason" required>
                    <Select id="cancel-reason" value={reason} onChange={(event) => setReason(event.target.value)}>
                      <option value="" disabled>Choose a reason</option>
                      {STAFF_CANCEL_REASONS.map((option) => <option key={option} value={option}>{option}</option>)}
                    </Select>
                  </Field>
                  <Field label="Note" htmlFor="cancel-note" required={noteRequired} hint={noteRequired ? undefined : 'Optional'}>
                    <Textarea id="cancel-note" value={note} onChange={(event) => setNote(event.target.value)} rows={2} />
                  </Field>
                </div>
              )}
              <div className="flex w-full justify-end gap-2">
                {canCancel && (delivered ? (
                  <Tip content="A delivered item can't be cancelled. Refund the order instead.">
                    <span><Button variant="secondary" size="sm" disabled><Ban /> Cancel order</Button></span>
                  </Tip>
                ) : confirming ? (
                  <>
                    <Button variant="secondary" size="sm" onClick={() => setConfirming(false)}>Back</Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={!reasonReady || cancel.isPending}
                      onClick={() => {
                        if (!order) return
                        cancel.mutate({ id: order.id, reason, note: note.trim() || undefined }, {
                          onSuccess: () => {
                            toast.success(`${order.orderNumber} cancelled`)
                            close(false)
                          },
                          onError: (error) => toast.error(errorMessage(error)),
                        })
                      }}
                    >
                      {cancel.isPending && <Loader2 className="animate-spin" />}
                      Confirm cancel
                    </Button>
                  </>
                ) : (
                  <Button variant="secondary" size="sm" onClick={() => setConfirming(true)}><Ban /> Cancel order</Button>
                ))}
                <Tip content="Waiting on POST /admin/orders/:id/refund">
                  <span><Button variant="secondary" size="sm" disabled><RotateCcw /> Refund</Button></span>
                </Tip>
              </div>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Dialog>
  )
}
