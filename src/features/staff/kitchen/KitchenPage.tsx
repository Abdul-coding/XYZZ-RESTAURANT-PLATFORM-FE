import { Check, Flame } from 'lucide-react'
import { useEffect, useState } from 'react'
import { kitchenOrders, markItemReady, myBranches, startKitchenOrder } from '../../../api/restaurant'
import { openEventStream } from '../../../api/sse'
import type { Branch, Order, OrderItem } from '../../../api/types'
import { messageOf, Notice } from '../../../components/Notice'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/input'
import { minutesSince } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useStaff } from '../StaffLayout'
import { LiveBadge, type LiveState } from '../ops-ui'

const columns = [
  { key: 'new', title: 'New', dot: 'bg-info', empty: 'No new tickets', match: (status: string) => status === 'ORDER_PLACED' },
  { key: 'cooking', title: 'Cooking', dot: 'bg-warning', empty: 'Nothing on the stove', match: (status: string) => status === 'PREPARING' },
  { key: 'ready', title: 'Waiting for pickup', dot: 'bg-success', empty: 'Nothing waiting at the pass', match: (status: string) => status !== 'ORDER_PLACED' && status !== 'PREPARING' },
]

export function KitchenPage() {
  const { staff } = useStaff()
  const [branches, setBranches] = useState<Branch[]>([])
  const [branchId, setBranchId] = useState('')
  const [orders, setOrders] = useState<Order[]>([])
  const [error, setError] = useState('')
  const [live, setLive] = useState<LiveState>('connecting')
  const [busy, setBusy] = useState('')
  const [now, setNow] = useState(() => new Date())
  const token = staff?.accessToken ?? ''
  const canCook = staff?.user.role === 'CHEF'
  // Only Admin chooses a branch; chefs, managers and waiters are fixed to their one branch.
  const canChooseBranch = staff?.user.role === 'ADMIN'

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!token) return
    // Only the branches this staff member is assigned to (all branches for admins).
    void myBranches(token).then((rows) => {
      setBranches(rows)
      setBranchId((current) => current || rows[0]?.id || '')
    }).catch((caught: unknown) => setError(messageOf(caught)))
  }, [token])

  useEffect(() => {
    if (!token || !branchId) return
    const load = () => kitchenOrders(token, branchId).then(setOrders).catch((caught: unknown) => setError(messageOf(caught)))
    setLive('connecting')
    void load().then(() => setLive((current) => current === 'connecting' ? 'live' : current))
    const stop = openEventStream(
      `/events/kitchen/${branchId}`,
      { Authorization: `Bearer ${token}` },
      () => {
        setLive('live')
        void load()
      },
      () => setLive('offline'),
    )
    return () => stop()
  }, [token, branchId])

  async function run(key: string, action: () => Promise<unknown>) {
    setError('')
    setBusy(key)
    try {
      await action()
      setOrders(await kitchenOrders(token, branchId))
    } catch (caught) {
      setError(messageOf(caught))
    } finally {
      setBusy('')
    }
  }

  const branchName = branches.find((branch) => branch.id === branchId)?.name ?? '—'

  return (
    <main className="space-y-4 px-4 pb-6 pt-4 sm:px-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-2xl font-bold tracking-tight">Kitchen</h1>
        {canChooseBranch ? (
          <Select aria-label="Branch" className="h-10 w-auto min-w-44" value={branchId} onChange={(event) => setBranchId(event.target.value)}>
            {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
          </Select>
        ) : (
          <span className="text-sm text-muted-foreground">{branchName}</span>
        )}
        <LiveBadge state={live} />
        <div className="ml-auto text-3xl font-bold tabular">
          {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>

      <Notice error={error} />
      {!canCook && <p className="text-sm text-muted-foreground">You are viewing the kitchen. Only chefs can start tickets or mark dishes ready.</p>}

      <div className="grid items-start gap-4 lg:grid-cols-3">
        {columns.map((column) => {
          const tickets = orders.filter((order) => column.match(order.status))
          return (
            <section key={column.key} className="space-y-3 rounded-2xl border bg-card p-3.5 lg:min-h-[calc(100dvh-11rem)]">
              <h2 className="flex items-center gap-2.5 text-base font-semibold">
                <span className={cn('size-2.5 rounded-full', column.dot)} aria-hidden />
                {column.title}
                <span className="rounded-full bg-muted px-2.5 py-0.5 text-sm font-medium text-muted-foreground tabular">{tickets.length}</span>
              </h2>
              {tickets.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">{column.empty}</p>}
              {tickets.map((order) => (
                <Ticket
                  key={order.id}
                  order={order}
                  now={now}
                  canCook={canCook}
                  busy={busy}
                  onStart={() => void run(order.id, () => startKitchenOrder(token, order.id))}
                  onReady={(item) => void run(item.id, () => markItemReady(token, item.id))}
                />
              ))}
            </section>
          )
        })}
      </div>
    </main>
  )
}

function Ticket({
  order,
  now,
  canCook,
  busy,
  onStart,
  onReady,
}: {
  order: Order
  now: Date
  canCook: boolean
  busy: string
  onStart: () => void
  onReady: (item: OrderItem) => void
}) {
  const minutes = Math.max(0, minutesSince(order.preparingStartedAt ?? order.createdAt, now))
  const late = minutes >= 15
  const slow = minutes >= 10

  return (
    <article className={cn('space-y-2.5 rounded-xl border bg-background p-3.5', late && 'border-danger/60')}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-baseline gap-2.5">
          <span className="text-2xl font-extrabold">T{order.diningSession?.table?.tableNumber ?? '—'}</span>
          <span className="truncate text-sm text-muted-foreground">{order.orderNumber}</span>
        </div>
        <span
          className={cn(
            'rounded-md px-2.5 py-1 text-base font-bold tabular',
            late ? 'bg-danger-subtle text-danger' : slow ? 'bg-warning-subtle text-warning' : 'bg-muted text-foreground',
          )}
          title={order.preparingStartedAt ? 'Time since cooking started' : 'Time since the order came in'}
        >
          {minutes} min
        </span>
      </div>
      <ul className="divide-y border-t">
        {order.items.map((item) => {
          const done = item.status === 'READY' || item.status === 'DELIVERED'
          return (
            <li key={item.id} className="flex min-h-12 items-center gap-3 py-1.5">
              <span className={cn('w-8 text-lg font-bold', done ? 'text-muted-foreground' : 'text-primary')}>{item.quantity}×</span>
              <span className="min-w-0 flex-1">
                <span className={cn('block text-[17px] font-semibold', done && 'text-muted-foreground line-through')}>{item.itemName}</span>
                {item.variantName && <span className="block text-sm text-muted-foreground">{item.variantName}</span>}
              </span>
              {canCook && item.status === 'PREPARING' && (
                <Button
                  className="h-10 bg-success px-3.5 font-semibold text-success-foreground hover:bg-success/90"
                  disabled={busy === item.id}
                  onClick={() => onReady(item)}
                >
                  <Check /> Ready
                </Button>
              )}
              {done && <span className="text-sm font-semibold text-success">{item.status === 'DELIVERED' ? 'Served' : 'Done'}</span>}
            </li>
          )
        })}
      </ul>
      {canCook && order.status === 'ORDER_PLACED' && (
        <Button className="h-12 w-full text-base font-semibold" disabled={busy === order.id} onClick={onStart}>
          <Flame /> Start cooking
        </Button>
      )}
    </article>
  )
}
