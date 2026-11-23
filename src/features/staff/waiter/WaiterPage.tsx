import { useEffect, useState, type FormEvent } from 'react'
import { formatMoney } from '../../../api/money'
import {
  assistedOrder, collectBill, deliverItem, getMenu, pendingBills, readyItems, scanTable, waiterCancelBill, waiterOrders,
} from '../../../api/restaurant'
import { openEventStream } from '../../../api/sse'
import type { MenuCategory, Order, OrderItem, PaymentIntent } from '../../../api/types'
import { messageOf, Notice } from '../../../components/Notice'
import { useStaff } from '../StaffLayout'

export function WaiterPage() {
  const { staff } = useStaff()
  const token = staff?.accessToken ?? ''
  const [orders, setOrders] = useState<Order[]>([])
  const [ready, setReady] = useState<OrderItem[]>([])
  const [bills, setBills] = useState<PaymentIntent[]>([])
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [live, setLive] = useState('')

  async function load() {
    const [nextOrders, nextReady, nextBills] = await Promise.all([
      waiterOrders(token),
      readyItems(token),
      pendingBills(token),
    ])
    setOrders(nextOrders)
    setReady(nextReady)
    setBills(nextBills)
  }

  useEffect(() => {
    if (!token) return
    void load().catch((caught: unknown) => setError(messageOf(caught)))
    return openEventStream(
      '/events/waiter',
      { Authorization: `Bearer ${token}` },
      (event) => {
        setLive(event.event)
        void load().catch(() => undefined)
      },
      (streamError) => setLive(streamError.message),
    )
  }, [token])

  async function run(action: () => Promise<unknown>, done: string) {
    setError('')
    setStatus('')
    try {
      await action()
      await load()
      setStatus(done)
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  return (
    <>
      <h1>Service</h1>
      <p>{live ? `Live: ${live}` : 'Assigned tables will show up here.'}</p>
      <Notice error={error} status={status} />
      <section>
        <h2>Ready to deliver</h2>
        {ready.length === 0 && <p>Nothing is waiting.</p>}
        {ready.map((item) => (
          <article key={item.id} className="card row">
            <span>
              {item.quantity} × {item.itemName}
              {item.order?.diningSession?.table ? ` · table ${item.order.diningSession.table.tableNumber}` : ''}
            </span>
            <button type="button" onClick={() => void run(() => deliverItem(token, item.id), 'Delivered')}>Deliver</button>
          </article>
        ))}
      </section>
      <section>
        <h2>Open orders</h2>
        {orders.map((order) => (
          <article key={order.id} className="card">
            <h3>{order.orderNumber}</h3>
            <p>{order.status}{order.diningSession?.table ? ` · table ${order.diningSession.table.tableNumber}` : ''}</p>
          </article>
        ))}
      </section>
      <section>
        <h2>Bills to collect</h2>
        {bills.length === 0 && <p>No unpaid table bills.</p>}
        {bills.map((bill) => (
          <article key={bill.id} className="card">
            <p>
              Table {bill.diningSession?.table?.tableNumber ?? '—'} · {formatMoney(bill.totalAmount)}
              {bill.customer?.name ? ` · ${bill.customer.name}` : ''}
            </p>
            <div className="row">
              <button type="button" onClick={() => void run(() => collectBill(token, bill.id, 'CASH'), 'Collected cash')}>Cash</button>
              <button type="button" onClick={() => void run(() => collectBill(token, bill.id, 'CARD'), 'Collected card')}>Card</button>
              <button type="button" className="secondary" onClick={() => void run(() => waiterCancelBill(token, bill.id), 'Bill cancelled')}>Cancel</button>
            </div>
          </article>
        ))}
      </section>
      <AssistedOrder token={token} onDone={(done) => void run(async () => undefined, done)} onError={setError} />
    </>
  )
}

function AssistedOrder({
  token,
  onDone,
  onError,
}: {
  token: string
  onDone: (done: string) => void
  onError: (message: string) => void
}) {
  const [qrToken, setQrToken] = useState('')
  const [tableId, setTableId] = useState('')
  const [branchId, setBranchId] = useState('')
  const [menu, setMenu] = useState<MenuCategory[]>([])
  const [itemId, setItemId] = useState('')
  const [phone, setPhone] = useState('')
  const [method, setMethod] = useState<'CASH' | 'CARD'>('CASH')

  async function findTable(event: FormEvent) {
    event.preventDefault()
    onError('')
    try {
      const scan = await scanTable(qrToken.trim())
      setTableId(scan.table.id)
      setBranchId(scan.branch.id)
      const categories = await getMenu(scan.branch.id)
      setMenu(categories)
      setItemId(categories.flatMap((category) => category.items)[0]?.id ?? '')
    } catch (caught) {
      onError(messageOf(caught))
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    onError('')
    try {
      await assistedOrder(token, {
        branchId,
        tableId,
        phone,
        method,
        items: [{ menuItemId: itemId, quantity: 1 }],
      })
      onDone('Assisted order sent to the kitchen')
    } catch (caught) {
      onError(messageOf(caught))
    }
  }

  const items = menu.flatMap((category) => category.items)

  return (
    <section className="card">
      <h2>Assisted order</h2>
      <p>Idle waiters can order for a guest who has no phone. Look up the table QR, then take cash or card.</p>
      <form onSubmit={(event) => void findTable(event)} className="row">
        <label>QR token<input value={qrToken} onChange={(event) => setQrToken(event.target.value)} /></label>
        <button type="submit" className="secondary">Find table</button>
      </form>
      {tableId && (
        <form onSubmit={(event) => void submit(event)} className="stack">
          <label>
            Dish
            <select value={itemId} onChange={(event) => setItemId(event.target.value)}>
              {items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label>Phone<input value={phone} onChange={(event) => setPhone(event.target.value)} required /></label>
          <label>
            Method
            <select value={method} onChange={(event) => setMethod(event.target.value as 'CASH' | 'CARD')}>
              <option value="CASH">Cash</option>
              <option value="CARD">Card</option>
            </select>
          </label>
          <button type="submit">Place assisted order</button>
        </form>
      )}
    </section>
  )
}
