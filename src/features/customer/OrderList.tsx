import { Clock, RefreshCw, Star } from 'lucide-react'
import { useEffect, useState } from 'react'
import { formatMoney } from '../../api/money'
import { cancelOrder, leaveTip, rateOrder, reportProblem, trackOrder } from '../../api/restaurant'
import type { Order, SessionBill } from '../../api/types'
import { messageOf, Notice } from '../../components/Notice'
import { Button } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/input'
import { cn } from '@/lib/utils'

const steps = ['Paid', 'Cooking', 'Ready', 'Served']
const stepOf: Record<string, number> = { ORDER_PLACED: 0, PREPARING: 1, READY: 2, COMPLETED: 3 }
const headline: Record<string, string> = {
  ORDER_PLACED: 'Order received',
  PREPARING: 'Being cooked',
  READY: 'Ready, on its way',
  COMPLETED: 'Served. Enjoy!',
  CANCELLED: 'Cancelled',
}
const itemTone: Record<string, string> = {
  ORDER_PLACED: 'bg-muted text-muted-foreground',
  PREPARING: 'bg-warning-subtle text-warning',
  READY: 'bg-info-subtle text-info',
  DELIVERED: 'bg-success-subtle text-success',
  CANCELLED: 'bg-muted text-muted-foreground',
}
const itemLabel: Record<string, string> = {
  ORDER_PLACED: 'Queued',
  PREPARING: 'Cooking',
  READY: 'Ready',
  DELIVERED: 'Served',
  CANCELLED: 'Cancelled',
}

export function OrderList({
  orders,
  sessionToken,
  onChange,
}: {
  orders: SessionBill['orders']
  sessionToken: string
  onChange: () => void
}) {
  if (!orders.length) {
    return <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">No orders for this visit yet.</p>
  }

  return (
    <section className="space-y-4">
      {orders.map((order) => (
        <OrderCard key={order.id} order={order} sessionToken={sessionToken} onChange={onChange} />
      ))}
    </section>
  )
}

function OrderCard({
  order,
  sessionToken,
  onChange,
}: {
  order: SessionBill['orders'][number]
  sessionToken: string
  onChange: () => void
}) {
  const [tracked, setTracked] = useState<Order | null>(null)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [now, setNow] = useState(() => Date.now())
  const shown = tracked && tracked.status === order.status ? tracked : order
  const secondsLeft = Math.max(0, 60 - Math.floor((now - new Date(order.createdAt).getTime()) / 1000))
  const canCancel = order.status !== 'CANCELLED' && order.status !== 'COMPLETED' && secondsLeft > 0
  const cancelled = shown.status === 'CANCELLED'
  const step = stepOf[shown.status] ?? 0
  const served = shown.status === 'COMPLETED' || shown.items.some((item) => item.status === 'DELIVERED')

  useEffect(() => {
    if (!canCancel) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [canCancel])

  async function run(action: () => Promise<unknown>, done: string) {
    setError('')
    setStatus('')
    try {
      await action()
      setStatus(done)
      onChange()
      return true
    } catch (caught) {
      setError(messageOf(caught))
      return false
    }
  }

  return (
    <article className="space-y-3">
      <div className={cn('space-y-4 rounded-2xl p-4', cancelled ? 'border bg-card' : 'bg-zinc-900 text-white')}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className={cn('text-[13px]', cancelled ? 'text-muted-foreground' : 'text-zinc-400')}>Order {shown.orderNumber}</div>
            <div className="text-2xl font-bold tracking-tight">{headline[shown.status] ?? shown.status}</div>
          </div>
          <div className="text-right">
            <div className={cn('text-[13px]', cancelled ? 'text-muted-foreground' : 'text-zinc-400')}>Total</div>
            <div className="text-lg font-semibold tabular">{formatMoney(shown.totalAmount)}</div>
          </div>
        </div>
        {!cancelled && (
          <ol className="grid grid-cols-4 gap-1.5" aria-label="Order progress">
            {steps.map((label, index) => (
              <li key={label} className="space-y-1.5" aria-current={index === step ? 'step' : undefined}>
                <span className={cn('block h-1.5 rounded-full', index <= step ? 'bg-indigo-400' : 'bg-zinc-700')} />
                <span className={cn('text-xs', index <= step ? 'text-white' : 'text-zinc-400')}>{label}</span>
              </li>
            ))}
          </ol>
        )}
      </div>

      <ul className="rounded-2xl border bg-card px-3.5">
        {shown.items.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3 border-b py-3 last:border-b-0">
            <span className="min-w-0 text-[15px]">
              {item.quantity} × {item.itemName}
              {item.variantName && <span className="text-muted-foreground"> ({item.variantName})</span>}
            </span>
            <span className={cn('shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium', itemTone[item.status] ?? 'bg-muted text-muted-foreground')}>
              {itemLabel[item.status] ?? item.status}
            </span>
          </li>
        ))}
      </ul>

      {canCancel && (
        <div className="flex items-center gap-2.5 rounded-xl border bg-card px-3 py-2.5 text-[13px] text-muted-foreground">
          <Clock className="size-4.5 shrink-0 text-warning" aria-hidden />
          <span className="flex-1">Changed your mind? You can cancel for {secondsLeft} more seconds.</span>
          <Button variant="secondary" size="sm" className="h-9 text-danger" onClick={() => void run(() => cancelOrder(sessionToken, order.id), 'Order cancelled')}>
            Cancel
          </Button>
        </div>
      )}

      <Notice error={error} status={status} />

      {!cancelled && shown.status !== 'COMPLETED' && (
        <div className="flex items-center justify-between gap-3 px-1 text-[13px] text-muted-foreground">
          <span>{served ? 'Some of your food is served. The rest is on its way.' : 'You can rate and tip once your food is served.'}</span>
          <button
            type="button"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2 font-medium text-primary hover:bg-primary-subtle"
            onClick={() => void run(async () => setTracked(await trackOrder(sessionToken, order.id)), 'Status updated')}
          >
            <RefreshCw className="size-3.5" aria-hidden /> Refresh
          </button>
        </div>
      )}

      {!cancelled && served && <Feedback order={order} sessionToken={sessionToken} onDone={run} />}
    </article>
  )
}

const tipOptions = [20, 40, 60]
const problemCategories = ['Food Quality', 'Wrong item', 'Took too long', 'Service', 'Other']

function Feedback({
  order,
  sessionToken,
  onDone,
}: {
  order: SessionBill['orders'][number]
  sessionToken: string
  onDone: (action: () => Promise<unknown>, done: string) => Promise<boolean>
}) {
  const orderId = order.id
  const [rating, setRating] = useState(0)
  const [feedback, setFeedback] = useState('')
  const [tip, setTip] = useState(0)
  const [customTip, setCustomTip] = useState('')
  // What was just sent, shown until the reloaded bill carries it.
  const [sentRating, setSentRating] = useState(0)
  const [sentTip, setSentTip] = useState(0)
  const [sending, setSending] = useState(false)
  const givenRating = order.rating || sentRating
  const givenTip = Number(order.tipAmount) || sentTip
  const [reporting, setReporting] = useState(false)
  const [category, setCategory] = useState(problemCategories[0])
  const [description, setDescription] = useState('')
  const tipAmount = tip === -1 ? Number(customTip) || 0 : tip

  async function send() {
    setSending(true)
    if (rating && !givenRating) {
      if (await onDone(() => rateOrder(sessionToken, { orderId, rating, feedback: feedback || undefined }), 'Thanks for rating')) setSentRating(rating)
    }
    if (tipAmount > 0 && !givenTip) {
      if (await onDone(() => leaveTip(sessionToken, { orderId, amount: tipAmount }), 'Thank you for the tip')) setSentTip(tipAmount)
    }
    setSending(false)
  }

  const label = [rating && !givenRating ? 'rating' : '', tipAmount > 0 && !givenTip ? `${formatMoney(tipAmount)} tip` : ''].filter(Boolean).join(' and ')

  return (
    <section className="space-y-4 rounded-2xl border bg-card p-4">
      {givenRating > 0 ? (
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-medium">Your rating</h3>
          <div className="flex gap-0.5" role="img" aria-label={`You rated this order ${givenRating} out of 5`}>
            {[1, 2, 3, 4, 5].map((value) => (
              <Star key={value} className={cn('size-5', value <= givenRating ? 'fill-amber-400 text-amber-400' : 'text-zinc-300')} strokeWidth={1.5} aria-hidden />
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <h3 className="text-[15px] font-semibold">How was it?</h3>
          <div className="flex gap-1" role="radiogroup" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={rating === value}
                aria-label={`${value} star${value > 1 ? 's' : ''}`}
                className="grid size-12 place-items-center"
                onClick={() => setRating(value)}
              >
                <Star className={cn('size-8', value <= rating ? 'fill-amber-400 text-amber-400' : 'text-zinc-300')} strokeWidth={1.5} />
              </button>
            ))}
          </div>
          {rating > 0 && (
            <Input className="h-11 text-base" placeholder="Anything to add? (optional)" value={feedback} onChange={(event) => setFeedback(event.target.value)} />
          )}
        </div>
      )}

      {givenTip > 0 ? (
        <div className="flex items-center justify-between gap-3 text-sm">
          <h3 className="font-medium">Your tip</h3>
          <span className="font-medium tabular">{formatMoney(givenTip)}</span>
        </div>
      ) : (
        <div className="space-y-2">
          <h3 className="text-sm font-medium">Tip your waiter</h3>
          <div className="grid grid-cols-4 gap-2">
            {[...tipOptions, -1].map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={tip === value}
                onClick={() => setTip(tip === value ? 0 : value)}
                className={cn(
                  'h-11 rounded-xl border text-sm font-medium',
                  tip === value ? 'border-2 border-primary bg-primary-subtle text-primary' : 'bg-card hover:bg-muted',
                )}
              >
                {value === -1 ? 'Other' : formatMoney(value).replace('.00', '')}
              </button>
            ))}
          </div>
          {tip === -1 && (
            <Input type="number" min={1} inputMode="numeric" className="h-11 text-base" placeholder="Amount in ₹" aria-label="Tip amount" value={customTip} onChange={(event) => setCustomTip(event.target.value)} />
          )}
        </div>
      )}

      {label && (
        <Button className="h-12 w-full rounded-xl text-[15px] font-semibold" disabled={sending} onClick={() => void send()}>
          Send {label}
        </Button>
      )}

      {!reporting ? (
        <button type="button" className="block w-full text-center text-[13px] text-muted-foreground underline-offset-2 hover:underline" onClick={() => setReporting(true)}>
          Something wrong? Tell us
        </button>
      ) : (
        <form
          className="space-y-2.5 border-t pt-4"
          onSubmit={(event) => {
            event.preventDefault()
            void onDone(() => reportProblem(sessionToken, { orderId, category, description }), 'Thanks, the manager has been told.')
              .then(() => setReporting(false))
          }}
        >
          <h3 className="text-sm font-medium">What went wrong?</h3>
          <div className="flex flex-wrap gap-2">
            {problemCategories.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={category === option}
                onClick={() => setCategory(option)}
                className={cn('h-9 rounded-full border px-3 text-sm', category === option ? 'border-foreground bg-foreground text-background' : 'bg-card')}
              >
                {option === 'Food Quality' ? 'Food quality' : option}
              </button>
            ))}
          </div>
          <Textarea className="text-base" placeholder="Tell us a little more" minLength={5} required value={description} onChange={(event) => setDescription(event.target.value)} />
          <Button type="submit" variant="secondary" className="h-11 w-full">Send to the manager</Button>
        </form>
      )}
    </section>
  )
}
