import { ArrowLeft, ChevronRight, ListOrdered, LockKeyhole, Minus, Plus, ReceiptText, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { formatMoney } from '../../api/money'
import {
  calculateCart, cancelBill, closeSession, confirmPayment, createDemoOrder, createPaymentIntent,
  getMenu, getSession, getSessionBill, identifyCustomer, scanTable,
} from '../../api/restaurant'
import { openEventStream } from '../../api/sse'
import type { CartItemInput, CartQuote, DiningCredentials, DiningSession, MenuCategory, ScanResult, SessionBill } from '../../api/types'
import { messageOf, Notice } from '../../components/Notice'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { BillSummary } from './BillSummary'
import { MenuBoard } from './MenuBoard'
import { OrderList } from './OrderList'
import { openTableVisit } from './visit'

export type CartLine = CartItemInput & { label: string; detail?: string; unitPrice: number }
type View = 'menu' | 'cart' | 'orders' | 'last'

function sameLine(a: CartItemInput, b: CartItemInput) {
  const addons = (line: CartItemInput) => [...(line.addonIds ?? [])].sort().join(',')
  return a.menuItemId === b.menuItemId && (a.variantId ?? '') === (b.variantId ?? '') && addons(a) === addons(b)
}

export function TableSession() {
  const { qrToken = '' } = useParams()
  const [scan, setScan] = useState<ScanResult | null>(null)
  const [session, setSession] = useState<DiningSession | null>(null)
  const [menu, setMenu] = useState<MenuCategory[]>([])
  const [cart, setCart] = useState<CartLine[]>([])
  const [quote, setQuote] = useState<CartQuote | null>(null)
  const [bill, setBill] = useState<SessionBill | null>(null)
  const [previous, setPrevious] = useState<DiningCredentials | null>(null)
  const [lastBill, setLastBill] = useState<SessionBill | null>(null)
  const [visitNumber, setVisitNumber] = useState(0)
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [view, setView] = useState<View>('menu')
  const [payMode, setPayMode] = useState<'ONLINE' | 'TABLE'>('ONLINE')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let stop = () => {}
    let cancelled = false

    async function start() {
      setError('')
      const found = await scanTable(qrToken)
      if (cancelled) return
      setScan(found)
      setPayMode(found.payments.online ? 'ONLINE' : 'TABLE')
      const { session: opened, previous: closed } = await openTableVisit(qrToken, found.table.id)
      if (cancelled) return
      setSession(opened)
      setPrevious(closed ?? null)
      const [categories, visitBill] = await Promise.all([
        getMenu(found.branch.id),
        getSessionBill(opened.id, opened.sessionToken),
      ])
      if (cancelled) return
      setMenu(categories)
      setBill(visitBill)
      stop = openEventStream(
        `/events/customer/${opened.id}`,
        { 'X-Session-Token': opened.sessionToken },
        () => {
          if (cancelled) return
          void getSessionBill(opened.id, opened.sessionToken).then(setBill).catch(() => undefined)
          void getSession(opened.id, opened.sessionToken).then(setSession).catch(() => undefined)
        },
        () => undefined,
      )
    }

    void start().catch((caught: unknown) => setError(messageOf(caught)))
    return () => {
      cancelled = true
      stop()
    }
  }, [qrToken, visitNumber])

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

  function addLine(item: CartLine) {
    setCart((current) => {
      const index = current.findIndex((line) => sameLine(line, item))
      if (index === -1) return [...current, item]
      return current.map((line, i) => i === index ? { ...line, quantity: Math.min(50, line.quantity + item.quantity) } : line)
    })
    setStatus('')
  }

  function changeQuantity(index: number, delta: number) {
    setCart((current) => current
      .map((line, i) => i === index ? { ...line, quantity: Math.min(50, line.quantity + delta) } : line)
      .filter((line) => line.quantity > 0))
  }

  function removeOne(menuItemId: string) {
    setCart((current) => {
      const index = current.map((line) => line.menuItemId).lastIndexOf(menuItemId)
      if (index === -1) return current
      return current
        .map((line, i) => i === index ? { ...line, quantity: line.quantity - 1 } : line)
        .filter((line) => line.quantity > 0)
    })
  }

  function items(): CartItemInput[] {
    return cart.map(({ menuItemId, variantId, quantity, addonIds }) => ({
      menuItemId, variantId, quantity, addonIds,
    }))
  }

  async function act(action: () => Promise<void>) {
    setError('')
    setBusy(true)
    try {
      await action()
    } catch (caught) {
      setError(messageOf(caught))
    } finally {
      setBusy(false)
    }
  }

  async function identify(event: FormEvent) {
    event.preventDefault()
    if (!session) return
    await act(async () => {
      await identifyCustomer(session.sessionToken, {
        diningSessionId: session.id,
        phone: phone.trim(),
        email: email.trim(),
        name: name || undefined,
      })
      setSession(await getSession(session.id, session.sessionToken))
    })
  }

  async function payOnline() {
    if (!session || !scan) return
    await act(async () => {
      const intent = await createPaymentIntent(session.sessionToken, {
        branchId: scan.branch.id,
        diningSessionId: session.id,
        channel: 'ONLINE',
        items: items(),
      })
      const reference = `demo_pay_${crypto.randomUUID().replace(/-/g, '')}`
      await confirmPayment(session.sessionToken, intent.id, reference)
      setCart([])
      await reloadBill()
      setStatus('Paid. The kitchen has your order.')
      setView('orders')
    })
  }

  async function payAtTable() {
    if (!session || !scan) return
    await act(async () => {
      await createPaymentIntent(session.sessionToken, {
        branchId: scan.branch.id,
        diningSessionId: session.id,
        channel: 'PAY_AT_TABLE',
        items: items(),
      })
      setCart([])
      await reloadBill()
      setStatus('A waiter is on the way to collect payment.')
      setView('orders')
    })
  }

  async function placeDemoOrder() {
    if (!session || !scan) return
    await act(async () => {
      await createDemoOrder(session.sessionToken, {
        branchId: scan.branch.id,
        diningSessionId: session.id,
        items: items(),
        paymentReference: `demo_pay_${crypto.randomUUID().replace(/-/g, '')}`,
      })
      setCart([])
      await reloadBill()
      setStatus('Demo order sent to the kitchen')
      setView('orders')
    })
  }

  async function dropBill() {
    if (!session || !unpaid) return
    await act(async () => {
      await cancelBill(session.sessionToken, unpaid.id)
      await reloadBill()
      setStatus('Unpaid order cancelled')
    })
  }

  async function finishVisit() {
    if (!session) return
    await act(async () => {
      setSession(await closeSession(session.id, session.sessionToken))
      setStatus('Visit closed. Thank you for dining with us.')
    })
  }

  async function reloadBill() {
    if (!session) return
    setBill(await getSessionBill(session.id, session.sessionToken))
  }

  async function reloadLastBill() {
    if (!previous) return
    setLastBill(await getSessionBill(previous.sessionId, previous.sessionToken))
  }

  async function showLastBill() {
    await act(async () => {
      await reloadLastBill()
      setView('last')
    })
  }

  function startNewVisit() {
    setStatus('')
    setView('menu')
    setVisitNumber((current) => current + 1)
  }

  const count = cart.reduce((sum, line) => sum + line.quantity, 0)
  const estimate = cart.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0)
  const quantities = cart.reduce<Record<string, number>>((all, line) => {
    all[line.menuItemId] = (all[line.menuItemId] ?? 0) + line.quantity
    return all
  }, {})
  const orders = bill?.orders ?? []
  const unpaid = bill?.unpaid ?? null
  const activeOrders = orders.filter((order) => order.status !== 'COMPLETED' && order.status !== 'CANCELLED').length
  const active = session?.status === 'ACTIVE'
  const place = scan ? `Table ${scan.table.number} · ${scan.branch.name}` : 'Opening your table…'
  const title = view === 'cart' ? 'Your order' : view === 'orders' ? 'My bill' : view === 'last' ? 'Last bill' : 'What would you like?'

  return (
    <div className="mx-auto min-h-dvh max-w-md bg-background pb-32">
      <header className="sticky top-0 z-20 border-b bg-card/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-2">
          {view !== 'menu' && (
            <Button variant="ghost" size="icon" className="-ml-2 size-11" aria-label="Back to menu" onClick={() => setView('menu')}>
              <ArrowLeft className="!size-5" />
            </Button>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] text-muted-foreground">{place}</p>
            <h1 className="text-xl font-bold tracking-tight">{title}</h1>
          </div>
          {view === 'menu' && session && (
            <Button variant="secondary" size="icon" className="relative size-11 rounded-xl" aria-label="My bill" onClick={() => setView('orders')}>
              <ListOrdered className="!size-5" />
              {activeOrders > 0 && (
                <span className="absolute -right-1.5 -top-1.5 rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">{activeOrders}</span>
              )}
            </Button>
          )}
        </div>
      </header>

      <div className="space-y-4 px-4 pt-4">
        <Notice error={error} status={status} />

        {unpaid && view !== 'cart' && view !== 'last' && (
          <div className="flex items-center gap-3 rounded-2xl border border-warning/30 bg-warning-subtle p-3.5">
            <ReceiptText className="size-5 shrink-0 text-warning" aria-hidden />
            <div className="min-w-0 flex-1 text-sm">
              <div className="font-semibold">{formatMoney(unpaid.totalAmount)} {unpaid.channel === 'ONLINE' ? 'online payment not finished' : 'to pay at the table'}</div>
              <div className="text-muted-foreground">{unpaid.channel === 'ONLINE' ? 'Cancel it to order again.' : 'A waiter will collect cash or card.'}</div>
            </div>
            <Button variant="secondary" size="sm" className="h-10" disabled={busy} onClick={() => void dropBill()}>Cancel</Button>
          </div>
        )}

        {session && !active && view === 'menu' && (
          <div className="space-y-3 rounded-xl border bg-card p-4 text-sm">
            <p className="text-muted-foreground">This visit is closed. Your bill is still here if you need it.</p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" className="h-11" onClick={() => setView('orders')}>View bill</Button>
              <Button className="h-11" onClick={startNewVisit}>Start a new visit</Button>
            </div>
          </div>
        )}

        {view === 'menu' && active && previous && orders.length === 0 && (
          <button type="button" className="flex w-full items-center justify-between rounded-xl border bg-card px-3.5 py-3 text-sm font-medium" disabled={busy} onClick={() => void showLastBill()}>
            View last bill <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
          </button>
        )}

        {view === 'menu' && active && (
          <MenuBoard categories={menu} quantities={quantities} onAdd={addLine} onRemoveOne={removeOne} />
        )}

        {view === 'cart' && (
          <>
            {cart.length === 0 ? (
              <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">Your cart is empty.</p>
            ) : (
              <section className="rounded-2xl border bg-card px-3.5">
                {cart.map((line, index) => (
                  <div key={`${line.menuItemId}-${index}`} className="flex items-center gap-3 border-b py-3 last:border-b-0">
                    <div className="min-w-0 flex-1">
                      <div className="text-[15px] font-medium">{line.label}</div>
                      {line.detail && <div className="truncate text-[13px] text-muted-foreground">{line.detail}</div>}
                    </div>
                    <div className="flex h-9 items-center rounded-lg border">
                      <button type="button" className="grid size-9 place-items-center text-primary" aria-label={line.quantity === 1 ? `Remove ${line.label}` : 'Remove one'} onClick={() => changeQuantity(index, -1)}>
                        {line.quantity === 1 ? <Trash2 className="size-4" /> : <Minus className="size-4" />}
                      </button>
                      <span className="min-w-5 text-center text-sm font-semibold tabular">{line.quantity}</span>
                      <button type="button" className="grid size-9 place-items-center text-primary" aria-label="Add one" onClick={() => changeQuantity(index, 1)}>
                        <Plus className="size-4" />
                      </button>
                    </div>
                    <span className="w-20 text-right text-sm font-semibold tabular">{formatMoney(line.unitPrice * line.quantity)}</span>
                  </div>
                ))}
              </section>
            )}

            {quote && (
              <section className="space-y-2 rounded-2xl border bg-card p-3.5 text-sm tabular">
                <div className="flex justify-between text-muted-foreground"><span>Item total</span><span>{formatMoney(quote.subtotal)}</span></div>
                <div className="flex justify-between text-muted-foreground"><span>Tax {Number(quote.taxPercentage)}%</span><span>{formatMoney(quote.taxAmount)}</span></div>
                <div className="flex justify-between border-t border-dashed pt-2 text-base font-bold"><span>To pay</span><span>{formatMoney(quote.total)}</span></div>
              </section>
            )}

            {session && cart.length > 0 && !session.customerId && (
              <form id="identify" onSubmit={(event) => void identify(event)} className="space-y-3 rounded-2xl border bg-card p-3.5">
                <div>
                  <h2 className="text-[15px] font-semibold">Your details</h2>
                  <p className="text-[13px] text-muted-foreground">Phone and email are needed before you pay, so we can send your receipt.</p>
                </div>
                <Field label="Phone" htmlFor="guest-phone" required>
                  <Input id="guest-phone" type="tel" autoComplete="tel" required className="h-11 text-base" value={phone} onChange={(event) => setPhone(event.target.value)} />
                </Field>
                <Field label="Email" htmlFor="guest-email" required>
                  <Input id="guest-email" type="email" autoComplete="email" required className="h-11 text-base" value={email} onChange={(event) => setEmail(event.target.value)} />
                </Field>
                <Field label="Name (optional)" htmlFor="guest-name">
                  <Input id="guest-name" autoComplete="given-name" className="h-11 text-base" value={name} onChange={(event) => setName(event.target.value)} />
                </Field>
              </form>
            )}

            {session?.customerId && cart.length > 0 && (
              <fieldset className="space-y-2.5">
                <legend className="mb-2.5 text-[15px] font-semibold">How would you like to pay?</legend>
                <div className={cn('grid gap-2.5', scan?.payments.online && 'grid-cols-2')}>
                  {([
                    ['ONLINE', 'Pay now', 'UPI or card. The kitchen starts right away.'],
                    ['TABLE', 'At the table', 'A waiter collects cash or card.'],
                  ] as const).filter(([mode]) => mode === 'TABLE' || scan?.payments.online).map(([mode, label, hint]) => (
                    <label
                      key={mode}
                      className={cn(
                        'flex cursor-pointer flex-col gap-1 rounded-2xl border bg-card p-3',
                        payMode === mode && 'border-2 border-primary bg-primary-subtle',
                      )}
                    >
                      <span className="flex items-center justify-between text-sm font-semibold">
                        {label}
                        <input type="radio" name="pay-mode" className="size-4 accent-primary" checked={payMode === mode} onChange={() => setPayMode(mode)} />
                      </span>
                      <span className="text-xs text-muted-foreground">{hint}</span>
                    </label>
                  ))}
                </div>
                {scan?.payments.demo && (
                  <button type="button" className="text-xs text-muted-foreground underline-offset-2 hover:underline" disabled={busy} onClick={() => void placeDemoOrder()}>
                    Place a demo order instead
                  </button>
                )}
              </fieldset>
            )}
          </>
        )}

        {view === 'orders' && session && (
          <>
            {bill && orders.length > 0 && <BillSummary bill={bill} />}
            <OrderList orders={[...orders].reverse()} sessionToken={session.sessionToken} onChange={() => void reloadBill()} />
            {active && (
              <Button variant="ghost" className="h-11 w-full text-muted-foreground" disabled={busy} onClick={() => void finishVisit()}>
                I'm done, close my visit
              </Button>
            )}
          </>
        )}

        {view === 'last' && previous && lastBill && (
          <>
            <BillSummary bill={lastBill} />
            <OrderList orders={[...lastBill.orders].reverse()} sessionToken={previous.sessionToken} onChange={() => void reloadLastBill()} />
          </>
        )}
      </div>

      {view === 'menu' && active && count > 0 && (
        <BottomBar>
          <button
            type="button"
            onClick={() => setView('cart')}
            className="flex h-14 w-full items-center justify-between rounded-2xl bg-primary px-4 text-primary-foreground shadow-lg shadow-primary/30"
          >
            <span className="text-left text-xs leading-tight opacity-90">
              {count} {count === 1 ? 'item' : 'items'}
              <strong className="block text-base opacity-100 tabular">{formatMoney(estimate)}</strong>
            </span>
            <span className="flex items-center gap-1 font-semibold">View cart <ChevronRight className="size-5" /></span>
          </button>
        </BottomBar>
      )}

      {view === 'cart' && session && cart.length > 0 && (
        <BottomBar>
          {!session.customerId ? (
            <Button type="submit" form="identify" className="h-14 w-full rounded-2xl text-base font-semibold" disabled={busy || !phone.trim() || !email.trim()}>
              Continue
            </Button>
          ) : payMode === 'ONLINE' ? (
            <Button className="h-14 w-full rounded-2xl text-base font-semibold" disabled={busy} onClick={() => void payOnline()}>
              <LockKeyhole /> Pay {quote ? formatMoney(quote.total) : ''}
            </Button>
          ) : (
            <Button className="h-14 w-full rounded-2xl text-base font-semibold" disabled={busy} onClick={() => void payAtTable()}>
              Send order, pay at table
            </Button>
          )}
        </BottomBar>
      )}
    </div>
  )
}

function BottomBar({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-background via-background to-transparent px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-6">
      <div className="mx-auto max-w-md">{children}</div>
    </div>
  )
}
