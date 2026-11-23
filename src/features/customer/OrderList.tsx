import { useState } from 'react'
import { formatMoney } from '../../api/money'
import { cancelOrder, getOrder, leaveTip, rateOrder, reportProblem, trackOrder } from '../../api/restaurant'
import type { Order } from '../../api/types'
import { messageOf, Notice } from '../../components/Notice'

export function OrderList({
  orders,
  sessionToken,
  onChange,
}: {
  orders: Order[]
  sessionToken: string
  onChange: () => void
}) {
  if (!orders.length) return <p>No orders for this visit yet.</p>

  return (
    <section>
      <h2>Orders</h2>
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
  order: Order
  sessionToken: string
  onChange: () => void
}) {
  const [tracked, setTracked] = useState<Order | null>(null)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const shown = tracked ?? order
  const ageMs = Date.now() - new Date(order.createdAt).getTime()
  const canCancel = order.status !== 'CANCELLED' && order.status !== 'COMPLETED' && ageMs < 60_000

  async function run(action: () => Promise<unknown>, done: string) {
    setError('')
    setStatus('')
    try {
      await action()
      setStatus(done)
      onChange()
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  return (
    <article className="card">
      <h3>{shown.orderNumber}</h3>
      <p>{shown.status} · {formatMoney(shown.totalAmount)}</p>
      <ul>
        {shown.items.map((item) => (
          <li key={item.id}>{item.quantity} × {item.itemName}{item.variantName ? ` (${item.variantName})` : ''} · {item.status}</li>
        ))}
      </ul>
      <div className="row">
        <button type="button" className="secondary" onClick={() => void run(async () => setTracked(await getOrder(sessionToken, order.id)), 'Order loaded')}>
          Details
        </button>
        <button type="button" className="secondary" onClick={() => void run(async () => setTracked(await trackOrder(sessionToken, order.id)), 'Tracking refreshed')}>
          Track
        </button>
        {canCancel && (
          <button type="button" className="secondary" onClick={() => void run(() => cancelOrder(sessionToken, order.id), 'Order cancelled')}>
            Cancel
          </button>
        )}
      </div>
      <FeedbackForms orderId={order.id} sessionToken={sessionToken} onDone={run} />
      <Notice error={error} status={status} />
    </article>
  )
}

function FeedbackForms({
  orderId,
  sessionToken,
  onDone,
}: {
  orderId: string
  sessionToken: string
  onDone: (action: () => Promise<unknown>, done: string) => Promise<void>
}) {
  const [rating, setRating] = useState(5)
  const [feedback, setFeedback] = useState('')
  const [tip, setTip] = useState(20)
  const [category, setCategory] = useState('Food Quality')
  const [description, setDescription] = useState('')

  return (
    <div className="stack">
      <form onSubmit={(event) => {
        event.preventDefault()
        void onDone(() => rateOrder(sessionToken, { orderId, rating, feedback: feedback || undefined }), 'Rating sent')
      }}>
        <div className="row">
          <label>
            Rating
            <input type="number" min={1} max={5} value={rating} onChange={(event) => setRating(Number(event.target.value))} />
          </label>
          <input value={feedback} placeholder="Note" onChange={(event) => setFeedback(event.target.value)} />
          <button type="submit" className="secondary">Rate</button>
        </div>
      </form>
      <form onSubmit={(event) => {
        event.preventDefault()
        void onDone(() => leaveTip(sessionToken, { orderId, amount: tip }), 'Tip sent')
      }}>
        <div className="row">
          <label>
            Tip
            <input type="number" min={1} value={tip} onChange={(event) => setTip(Number(event.target.value))} />
          </label>
          <button type="submit" className="secondary">Tip</button>
        </div>
      </form>
      <form onSubmit={(event) => {
        event.preventDefault()
        void onDone(
          () => reportProblem(sessionToken, { orderId, category, description }),
          'Problem reported',
        )
      }}>
        <div className="row">
          <input value={category} onChange={(event) => setCategory(event.target.value)} />
          <input value={description} placeholder="What went wrong" minLength={5} onChange={(event) => setDescription(event.target.value)} />
          <button type="submit" className="secondary">Report</button>
        </div>
      </form>
    </div>
  )
}
