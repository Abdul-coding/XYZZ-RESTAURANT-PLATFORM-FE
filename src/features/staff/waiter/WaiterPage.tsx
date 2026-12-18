import { CreditCard, HandCoins, Plus, X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { formatMoney } from '../../../api/money'
import {
  assistedOrder, collectBill, deliverItem, getMenu, pendingBills, readyItems, scanTable, waiterCancelBill, waiterOrders,
} from '../../../api/restaurant'
import { openEventStream } from '../../../api/sse'
import type { MenuCategory, Order, OrderItem, PaymentIntent } from '../../../api/types'
import { messageOf, Notice } from '../../../components/Notice'
import { StatusBadge } from '@/components/domain/StatusBadge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, Input, Select } from '@/components/ui/input'
import { formatRelative } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useStaff } from '../StaffLayout'
import { EmptyRow, LiveBadge, OpsSection, TableChip, type LiveState } from '../ops-ui'

export function WaiterPage() {
  const { staff } = useStaff()
  const token = staff?.accessToken ?? ''
  const [orders, setOrders] = useState<Order[]>([])
  const [ready, setReady] = useState<OrderItem[]>([])
  const [bills, setBills] = useState<PaymentIntent[]>([])
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [live, setLive] = useState<LiveState>('connecting')
  const [busy, setBusy] = useState('')
  const [assisting, setAssisting] = useState(false)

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
    void load().then(() => setLive((current) => current === 'connecting' ? 'live' : current))
      .catch((caught: unknown) => setError(messageOf(caught)))
    return openEventStream(
      '/events/waiter',
      { Authorization: `Bearer ${token}` },
      () => {
        setLive('live')
        void load().catch(() => undefined)
      },
      () => setLive('offline'),
    )
  }, [token])

  async function run(key: string, action: () => Promise<unknown>, done: string) {
    setError('')
    setStatus('')
    setBusy(key)
    try {
      await action()
      await load()
      setStatus(done)
    } catch (caught) {
      setError(messageOf(caught))
    } finally {
      setBusy('')
    }
  }

  const stats = [
    { label: 'To deliver', value: ready.length, tone: 'text-info' },
    { label: 'Bills', value: bills.length, tone: 'text-warning' },
    { label: 'Open orders', value: orders.length, tone: 'text-foreground' },
  ]

  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 pb-32 pt-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight">Service</h1>
        <LiveBadge state={live} />
      </div>

      <div className="grid grid-cols-3 gap-2">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-xl border bg-card px-3 py-2.5">
            <div className={cn('text-2xl font-bold tabular', stat.tone)}>{stat.value}</div>
            <div className="text-xs text-muted-foreground">{stat.label}</div>
          </div>
        ))}
      </div>

      <Notice error={error} status={status} />

      <OpsSection title="Ready to deliver" count={ready.length}>
        {ready.length === 0 && <EmptyRow>Nothing waiting. Dishes show up here as soon as the kitchen marks them ready.</EmptyRow>}
        {ready.map((item) => (
          <article key={item.id} className="flex items-center gap-3 rounded-2xl border bg-card p-3">
            <TableChip table={item.order?.diningSession?.table?.tableNumber} tone="info" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-semibold">
                {item.quantity} × {item.itemName}
                {item.variantName && <span className="font-normal text-muted-foreground"> · {item.variantName}</span>}
              </div>
              {item.readyAt && <div className="text-xs text-muted-foreground">Ready {formatRelative(item.readyAt)}</div>}
            </div>
            <Button
              className="h-11 px-4"
              disabled={busy === item.id}
              onClick={() => void run(item.id, () => deliverItem(token, item.id), 'Marked as delivered')}
            >
              Deliver
            </Button>
          </article>
        ))}
      </OpsSection>

      <OpsSection title="Bills to collect" count={bills.length}>
        {bills.length === 0 && <EmptyRow>No unpaid table bills.</EmptyRow>}
        {bills.map((bill) => (
          <article key={bill.id} className="space-y-3 rounded-2xl border border-warning/30 bg-card p-3.5">
            <div className="flex items-center gap-3">
              <TableChip table={bill.diningSession?.table?.tableNumber} tone="warning" />
              <div className="min-w-0 flex-1">
                <div className="text-xl font-bold tabular">{formatMoney(bill.totalAmount)}</div>
                <div className="truncate text-xs text-muted-foreground">
                  {bill.customer?.name || bill.customer?.phone || 'Guest'} · pay at table
                </div>
              </div>
            </div>
            <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
              <Button
                className="h-11 bg-success text-success-foreground hover:bg-success/90"
                disabled={busy === bill.id}
                onClick={() => void run(bill.id, () => collectBill(token, bill.id, 'CASH'), 'Cash collected. Order sent to the kitchen.')}
              >
                <HandCoins /> Cash
              </Button>
              <Button
                className="h-11 bg-success text-success-foreground hover:bg-success/90"
                disabled={busy === bill.id}
                onClick={() => void run(bill.id, () => collectBill(token, bill.id, 'CARD'), 'Card payment collected. Order sent to the kitchen.')}
              >
                <CreditCard /> Card
              </Button>
              <Button
                variant="secondary"
                size="icon"
                className="size-11 text-danger"
                aria-label="Cancel bill"
                disabled={busy === bill.id}
                onClick={() => void run(bill.id, () => waiterCancelBill(token, bill.id), 'Bill cancelled')}
              >
                <X />
              </Button>
            </div>
          </article>
        ))}
      </OpsSection>

      <OpsSection title="My open orders" count={orders.length}>
        {orders.length === 0 && <EmptyRow>No open orders on your tables.</EmptyRow>}
        <div className="grid gap-2 sm:grid-cols-2">
          {orders.map((order) => (
            <article key={order.id} className="flex items-center justify-between gap-3 rounded-xl border bg-card px-3.5 py-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold">
                  {order.diningSession?.table ? `Table ${order.diningSession.table.tableNumber}` : 'Table —'}
                </div>
                <div className="truncate text-xs text-muted-foreground">{order.orderNumber}{order.items?.length ? ` · ${order.items.length} items` : ''}</div>
              </div>
              <StatusBadge kind="order" value={order.status} />
            </article>
          ))}
        </div>
      </OpsSection>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center bg-gradient-to-t from-background via-background/90 to-transparent px-4 pb-5 pt-8">
        <Button className="pointer-events-auto h-12 rounded-xl bg-foreground px-5 text-background shadow-lg hover:bg-foreground/90" onClick={() => setAssisting(true)}>
          <Plus /> Assisted order
        </Button>
      </div>

      <Dialog open={assisting} onOpenChange={setAssisting}>
        <DialogContent className="max-sm:bottom-0 max-sm:top-auto max-sm:w-full max-sm:max-w-none max-sm:translate-y-0 max-sm:rounded-b-none">
          <DialogHeader>
            <DialogTitle>Assisted order</DialogTitle>
            <DialogDescription>For a guest without a phone. Find the table by its QR code, then take cash or card.</DialogDescription>
          </DialogHeader>
          <AssistedOrder
            token={token}
            onDone={(done) => {
              setAssisting(false)
              void run('assisted', async () => undefined, done)
            }}
          />
        </DialogContent>
      </Dialog>
    </main>
  )
}

function AssistedOrder({ token, onDone }: { token: string; onDone: (done: string) => void }) {
  const [qrToken, setQrToken] = useState('')
  const [tableId, setTableId] = useState('')
  const [tableLabel, setTableLabel] = useState('')
  const [branchId, setBranchId] = useState('')
  const [menu, setMenu] = useState<MenuCategory[]>([])
  const [itemId, setItemId] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [method, setMethod] = useState<'CASH' | 'CARD'>('CASH')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function findTable(event: FormEvent) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const scan = await scanTable(qrToken.trim())
      setTableId(scan.table.id)
      setTableLabel(`Table ${scan.table.number} · ${scan.branch.name}`)
      setBranchId(scan.branch.id)
      const categories = await getMenu(scan.branch.id)
      setMenu(categories)
      setItemId(categories.flatMap((category) => category.items)[0]?.id ?? '')
    } catch (caught) {
      setError(messageOf(caught))
    } finally {
      setBusy(false)
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      await assistedOrder(token, {
        branchId,
        tableId,
        phone: phone.trim(),
        email: email.trim(),
        method,
        items: [{ menuItemId: itemId, quantity: 1 }],
      })
      onDone('Assisted order sent to the kitchen')
    } catch (caught) {
      setError(messageOf(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-4">
      <Notice error={error} />
      {!tableId ? (
        <form onSubmit={(event) => void findTable(event)} className="grid gap-3">
          <Field label="Table QR token" htmlFor="assist-qr">
            <Input id="assist-qr" className="h-11 text-base" value={qrToken} onChange={(event) => setQrToken(event.target.value)} required />
          </Field>
          <Button type="submit" className="h-11" disabled={busy || !qrToken.trim()}>Find table</Button>
        </form>
      ) : (
        <form onSubmit={(event) => void submit(event)} className="grid gap-3">
          <div className="flex items-center justify-between rounded-lg bg-muted px-3 py-2 text-sm">
            <span className="font-medium">{tableLabel}</span>
            <button type="button" className="text-primary hover:underline" onClick={() => setTableId('')}>Change</button>
          </div>
          <Field label="Dish" htmlFor="assist-dish">
            <Select id="assist-dish" className="h-11 text-base" value={itemId} onChange={(event) => setItemId(event.target.value)}>
              {menu.map((category) => (
                <optgroup key={category.id} label={category.name}>
                  {category.items.map((item) => <option key={item.id} value={item.id}>{item.name} · {formatMoney(item.basePrice)}</option>)}
                </optgroup>
              ))}
            </Select>
          </Field>
          <Field label="Guest phone" htmlFor="assist-phone" required>
            <Input id="assist-phone" type="tel" className="h-11 text-base" value={phone} onChange={(event) => setPhone(event.target.value)} required />
          </Field>
          <Field label="Guest email" htmlFor="assist-email" required>
            <Input id="assist-email" type="email" className="h-11 text-base" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </Field>
          <fieldset className="grid gap-1.5">
            <legend className="mb-1.5 text-[13px] font-medium">Payment</legend>
            <div className="grid grid-cols-2 gap-2">
              {(['CASH', 'CARD'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={method === option}
                  onClick={() => setMethod(option)}
                  className={cn(
                    'h-11 rounded-lg border text-sm font-medium',
                    method === option ? 'border-primary bg-primary-subtle text-primary' : 'bg-card hover:bg-muted',
                  )}
                >
                  {option === 'CASH' ? 'Cash' : 'Card'}
                </button>
              ))}
            </div>
          </fieldset>
          <Button type="submit" className="h-11" disabled={busy || !itemId}>Place order</Button>
        </form>
      )}
    </div>
  )
}
