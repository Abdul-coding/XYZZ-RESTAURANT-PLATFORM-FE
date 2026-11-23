import { useEffect, useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { formatMoney } from '../../api/money'
import {
  calculateCart, cancelBill, closeSession, confirmPayment, createDemoOrder, createPaymentIntent,
  getMenu, getSession, identifyCustomer, listSessionOrders, openSession, scanTable,
} from '../../api/restaurant'
import { openEventStream } from '../../api/sse'
import type { CartItemInput, CartQuote, DiningSession, MenuCategory, Order, PaymentIntent, ScanResult } from '../../api/types'
import { writeDiningCredentials } from '../../api/session'
import { messageOf, Notice } from '../../components/Notice'
import { MenuBoard } from './MenuBoard'
import { OrderList } from './OrderList'

type CartLine = CartItemInput & { label: string }

export function TableSession() {
  const { qrToken = '' } = useParams()
  const [scan, setScan] = useState<ScanResult | null>(null)
  const [session, setSession] = useState<DiningSession | null>(null)
  const [menu, setMenu] = useState<MenuCategory[]>([])
  const [cart, setCart] = useState<CartLine[]>([])
  const [quote, setQuote] = useState<CartQuote | null>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [bill, setBill] = useState<PaymentIntent | null>(null)
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [live, setLive] = useState('')

  useEffect(() => {
    let stop = () => {}
    let cancelled = false

    async function start() {
      setError('')
      const found = await scanTable(qrToken)
      if (cancelled) return
      setScan(found)
      const opened = found.activeSession
        ? await getSession(found.activeSession.id, found.activeSession.sessionToken)
        : await openSession(found.table.id)
      if (cancelled) return
      setSession(opened)
      writeDiningCredentials({ sessionId: opened.id, sessionToken: opened.sessionToken })
      const [categories, visitOrders] = await Promise.all([
        getMenu(found.branch.id),
        listSessionOrders(opened.id, opened.sessionToken),
      ])
      if (cancelled) return
      setMenu(categories)
      setOrders(visitOrders)
      stop = openEventStream(
        `/events/customer/${opened.id}`,
        { 'X-Session-Token': opened.sessionToken },
        (event) => {
          setLive(event.event)
          void listSessionOrders(opened.id, opened.sessionToken).then(setOrders).catch(() => undefined)
          void getSession(opened.id, opened.sessionToken).then(setSession).catch(() => undefined)
        },
        (streamError) => setLive(streamError.message),
      )
    }

    void start().catch((caught: unknown) => setError(messageOf(caught)))
    return () => {
      cancelled = true
      stop()
    }
  }, [qrToken])

  useEffect(() => {
    if (!scan || cart.length === 0) {
      setQuote(null)
      return
    }
    const timer = window.setTimeout(() => {
      void calculateCart({
        branchId: scan.branch.id,
        items: cart.map(({ menuItemId, variantId, quantity, addonIds }) => ({
          menuItemId, variantId, quantity, addonIds,
        })),
      }).then(setQuote).catch((caught: unknown) => setError(messageOf(caught)))
    }, 250)
    return () => window.clearTimeout(timer)
  }, [cart, scan])

  function addLine(item: CartItemInput, label: string) {
    setCart((current) => [...current, { ...item, label }])
    setStatus('')
  }

  async function identify(event: FormEvent) {
    event.preventDefault()
    if (!session) return
    setError('')
    try {
      await identifyCustomer(session.sessionToken, {
        diningSessionId: session.id,
        phone: phone || undefined,
        email: email || undefined,
        name: name || undefined,
      })
      setSession(await getSession(session.id, session.sessionToken))
      setStatus('You are checked in for this table')
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  function items(): CartItemInput[] {
    return cart.map(({ menuItemId, variantId, quantity, addonIds }) => ({
      menuItemId, variantId, quantity, addonIds,
    }))
  }

  async function payOnline() {
    if (!session || !scan) return
    setError('')
    try {
      const intent = await createPaymentIntent(session.sessionToken, {
        branchId: scan.branch.id,
        diningSessionId: session.id,
        channel: 'ONLINE',
        items: items(),
      })
      const reference = `demo_pay_${crypto.randomUUID().replace(/-/g, '')}`
      await confirmPayment(session.sessionToken, intent.id, reference)
      setCart([])
      setBill(null)
      setOrders(await listSessionOrders(session.id, session.sessionToken))
      setStatus('Paid online. The kitchen has the order.')
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  async function payAtTable() {
    if (!session || !scan) return
    setError('')
    try {
      const intent = await createPaymentIntent(session.sessionToken, {
        branchId: scan.branch.id,
        diningSessionId: session.id,
        channel: 'PAY_AT_TABLE',
        items: items(),
      })
      setBill(intent)
      setCart([])
      setStatus('Waiting for a waiter to collect payment')
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  async function placeDemoOrder() {
    if (!session || !scan) return
    setError('')
    try {
      await createDemoOrder(session.sessionToken, {
        branchId: scan.branch.id,
        diningSessionId: session.id,
        items: items(),
        paymentReference: `demo_pay_${crypto.randomUUID().replace(/-/g, '')}`,
        provider: 'DEMO',
      })
      setCart([])
      setOrders(await listSessionOrders(session.id, session.sessionToken))
      setStatus('Demo order sent to the kitchen')
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  async function dropBill() {
    if (!session || !bill) return
    setError('')
    try {
      await cancelBill(session.sessionToken, bill.id)
      setBill(null)
      setStatus('Unpaid bill cancelled')
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  async function finishVisit() {
    if (!session) return
    setError('')
    try {
      const closed = await closeSession(session.id, session.sessionToken)
      setSession(closed)
      setStatus('Visit closed')
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  async function reloadOrders() {
    if (!session) return
    setOrders(await listSessionOrders(session.id, session.sessionToken))
  }

  return (
    <>
      <h1>{scan ? `${scan.branch.name} · Table ${scan.table.number}` : 'Table'}</h1>
      <p>{session ? `Visit ${session.status}` : 'Opening the table…'}{live ? ` · live: ${live}` : ''}</p>
      <Notice error={error} status={status} />
      {session?.status === 'ACTIVE' && <MenuBoard categories={menu} onAdd={addLine} />}
      {cart.length > 0 && (
        <section className="card">
          <h2>Cart</h2>
          <ul>
            {cart.map((line, index) => (
              <li key={`${line.menuItemId}-${index}`}>{line.quantity} × {line.label}</li>
            ))}
          </ul>
          {quote && <p>Total {formatMoney(quote.total)} including tax {formatMoney(quote.taxAmount)}</p>}
          <button type="button" className="secondary" onClick={() => setCart([])}>Clear</button>
        </section>
      )}
      {session && cart.length > 0 && (
        <section className="card">
          <h2>Checkout</h2>
          {!session.customerId && (
            <form onSubmit={(event) => void identify(event)} className="stack">
              <p>Phone or email is required before payment.</p>
              <label>Name<input value={name} onChange={(event) => setName(event.target.value)} /></label>
              <label>Phone<input value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
              <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
              <button type="submit">Continue</button>
            </form>
          )}
          {session.customerId && (
            <div className="row">
              <button type="button" onClick={() => void payOnline()}>Pay online</button>
              <button type="button" className="secondary" onClick={() => void payAtTable()}>Pay at table</button>
              <button type="button" className="secondary" onClick={() => void placeDemoOrder()}>Demo order</button>
            </div>
          )}
        </section>
      )}
      {bill && (
        <section className="card">
          <h2>Table bill</h2>
          <p>{bill.status} · {formatMoney(bill.totalAmount)}</p>
          <button type="button" className="secondary" onClick={() => void dropBill()}>Cancel bill</button>
        </section>
      )}
      {session && <OrderList orders={orders} sessionToken={session.sessionToken} onChange={() => void reloadOrders()} />}
      {session?.status === 'ACTIVE' && (
        <button type="button" className="secondary" onClick={() => void finishVisit()}>Close visit</button>
      )}
    </>
  )
}
