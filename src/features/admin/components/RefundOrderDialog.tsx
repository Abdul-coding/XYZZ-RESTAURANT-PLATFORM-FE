import { Info, Loader2, RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { formatMoney } from '@/api/money'
import { DEFAULT_REFUND_PERCENT, REFUND_REASONS } from '@/api/restaurant'
import type { AdminOrderDetail } from '@/api/types'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Field, Input, Select, Textarea } from '@/components/ui/input'
import { errorMessage } from '@/components/domain/States'
import { useRefundOrder } from '../queries'

type Mode = 'percent' | 'amount'

const round2 = (value: number) => Math.round(value * 100) / 100

/** Paid total: payments that were captured (refunded ones still count as paid). */
export function paidTotal(order: AdminOrderDetail) {
  return order.payments
    .filter((payment) => payment.status === 'SUCCESS' || payment.status === 'REFUNDED')
    .reduce((sum, payment) => sum + Number(payment.amount), 0)
}

export function RefundOrderDialog({
  order,
  open,
  onOpenChange,
}: {
  order: AdminOrderDetail
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const refund = useRefundOrder()
  const paid = paidTotal(order)
  const left = Number(order.refundableAmount)
  const maxPercent = paid > 0 ? Math.min(100, Math.floor((left / paid) * 10000) / 100) : 0
  const startPercent = Math.min(order.status === 'CANCELLED' ? 100 : DEFAULT_REFUND_PERCENT, maxPercent)

  const [mode, setMode] = useState<Mode>('percent')
  const [percentText, setPercentText] = useState(String(startPercent))
  const [amountText, setAmountText] = useState('')
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')

  const reset = () => {
    setMode('percent')
    setPercentText(String(startPercent))
    setAmountText('')
    setReason('')
    setNote('')
  }

  const close = (next: boolean) => {
    if (!next) reset()
    onOpenChange(next)
  }

  const amount = useMemo(() => {
    if (mode === 'percent') {
      const percent = Number(percentText)
      return Number.isFinite(percent) ? round2((paid * percent) / 100) : NaN
    }
    const value = Number(amountText)
    return Number.isFinite(value) ? round2(value) : NaN
  }, [mode, percentText, amountText, paid])

  const amountError = !Number.isFinite(amount) || amount <= 0
    ? 'Enter more than zero'
    : amount > left + 0.001
      ? `Only ${formatMoney(left)} is left to refund`
      : undefined
  const noteRequired = reason === 'Other'
  const ready = !amountError && Boolean(reason) && (!noteRequired || note.trim().length > 0)
  const isFull = !amountError && Math.abs(amount - left) < 0.005

  const quick = [50, DEFAULT_REFUND_PERCENT, 100].filter((value, index, list) => list.indexOf(value) === index)

  const submit = () => {
    if (!ready) return
    const trimmedNote = note.trim() || undefined
    const body = mode === 'percent'
      ? { percent: Number(percentText), reason, note: trimmedNote }
      : { amount, reason, note: trimmedNote }
    refund.mutate({ id: order.id, ...body }, {
      onSuccess: (result) => {
        toast.success(`Refund of ${formatMoney(result.refund.amount)} recorded for ${order.orderNumber}`)
        close(false)
      },
      onError: (error) => toast.error(errorMessage(error)),
    })
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Refund {order.orderNumber}</DialogTitle>
          <DialogDescription>
            Paid {formatMoney(paid)}
            {Number(order.refundedAmount) > 0 && <> · already refunded {formatMoney(order.refundedAmount)}</>}
            {' '}· {formatMoney(left)} left to refund
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <div className="inline-flex w-fit rounded-md border p-0.5 text-sm" role="radiogroup" aria-label="Refund by">
            {(['percent', 'amount'] as const).map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={mode === option}
                data-active={mode === option}
                className="rounded px-3 py-1 text-muted-foreground data-[active=true]:bg-muted data-[active=true]:font-medium data-[active=true]:text-foreground"
                onClick={() => {
                  setMode(option)
                  if (option === 'amount' && Number.isFinite(amount) && amount > 0) setAmountText(amount.toFixed(2))
                  if (option === 'percent' && paid > 0 && Number.isFinite(amount)) setPercentText(String(round2((amount / paid) * 100)))
                }}
              >
                {option === 'percent' ? 'Percent' : 'Amount'}
              </button>
            ))}
          </div>

          {mode === 'percent' ? (
            <Field label="Percent of paid total" htmlFor="refund-percent" required error={amountError}>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  id="refund-percent"
                  type="number"
                  inputMode="decimal"
                  min={0.01}
                  max={100}
                  step="0.01"
                  className="w-28"
                  value={percentText}
                  onChange={(event) => setPercentText(event.target.value)}
                />
                <span className="text-sm text-muted-foreground">%</span>
                {quick.map((value) => (
                  <Button
                    key={value}
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={value > maxPercent + 0.001}
                    onClick={() => setPercentText(String(value))}
                  >
                    {value}%
                  </Button>
                ))}
                {maxPercent > 0 && maxPercent < 100 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setMode('amount')
                      setAmountText(left.toFixed(2))
                    }}
                  >
                    Rest ({formatMoney(left)})
                  </Button>
                )}
              </div>
            </Field>
          ) : (
            <Field label="Amount" htmlFor="refund-amount" required error={amountError} hint={`Up to ${formatMoney(left)}`}>
              <Input
                id="refund-amount"
                type="number"
                inputMode="decimal"
                min={0.01}
                max={left}
                step="0.01"
                className="w-40"
                value={amountText}
                onChange={(event) => setAmountText(event.target.value)}
              />
            </Field>
          )}

          <Field label="Reason" htmlFor="refund-reason" required>
            <Select id="refund-reason" value={reason} onChange={(event) => setReason(event.target.value)}>
              <option value="" disabled>Choose a reason</option>
              {REFUND_REASONS.map((option) => <option key={option} value={option}>{option}</option>)}
            </Select>
          </Field>
          <Field label="Note" htmlFor="refund-note" required={noteRequired} hint={noteRequired ? undefined : 'Optional'}>
            <Textarea id="refund-note" rows={2} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
          </Field>

          <p className="flex gap-2 rounded-md border border-warning/30 bg-warning-subtle p-3 text-sm">
            <Info className="mt-0.5 size-4 shrink-0" />
            <span>No payment gateway is connected yet, so this only records the refund. Hand back the cash or reverse the card payment yourself.</span>
          </p>
        </div>

        <DialogFooter>
          <Button variant="secondary" onClick={() => close(false)}>Cancel</Button>
          <Button variant="destructive" disabled={!ready || refund.isPending} onClick={submit}>
            {refund.isPending ? <Loader2 className="animate-spin" /> : <RotateCcw />}
            {amountError ? 'Refund' : `Refund ${formatMoney(amount)}${isFull ? ' (full)' : ''}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
