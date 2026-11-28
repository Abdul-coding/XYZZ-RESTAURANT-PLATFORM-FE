import { useEffect, useState } from 'react'
import { formatMoney } from '../../../api/money'
import { kitchenOrders, markItemReady, myBranches, startKitchenOrder } from '../../../api/restaurant'
import { openEventStream } from '../../../api/sse'
import type { Branch, Order } from '../../../api/types'
import { messageOf, Notice } from '../../../components/Notice'
import { useStaff } from '../StaffLayout'

export function KitchenPage() {
  const { staff } = useStaff()
  const [branches, setBranches] = useState<Branch[]>([])
  const [branchId, setBranchId] = useState('')
  const [orders, setOrders] = useState<Order[]>([])
  const [error, setError] = useState('')
  const [live, setLive] = useState('')
  const token = staff?.accessToken ?? ''
  const canCook = staff?.user.role === 'CHEF'
  // Only Admin chooses a branch; chefs, managers and waiters are fixed to their one branch.
  const canChooseBranch = staff?.user.role === 'ADMIN'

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
    let stop = () => {}
    const load = () => kitchenOrders(token, branchId).then(setOrders).catch((caught: unknown) => setError(messageOf(caught)))
    void load()
    stop = openEventStream(
      `/events/kitchen/${branchId}`,
      { Authorization: `Bearer ${token}` },
      (event) => {
        setLive(event.event)
        void load()
      },
      (streamError) => setLive(streamError.message),
    )
    return () => stop()
  }, [token, branchId])

  async function run(action: () => Promise<unknown>) {
    setError('')
    try {
      await action()
      setOrders(await kitchenOrders(token, branchId))
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  return (
    <>
      <h1>Kitchen</h1>
      <p>{live ? `Live: ${live}` : 'Waiting for tickets'}</p>
      <Notice error={error} />
      {!canChooseBranch ? (
        // Fixed to the user's one branch: show it, do not offer a switch.
        <p>Branch: <strong>{branches.find((branch) => branch.id === branchId)?.name ?? '—'}</strong></p>
      ) : (
        <label>
          Branch
          <select value={branchId} onChange={(event) => setBranchId(event.target.value)}>
            {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
          </select>
        </label>
      )}
      {orders.length === 0 && <p>No paid tickets.</p>}
      {orders.map((order) => (
        <article key={order.id} className="card">
          <h2>{order.orderNumber}</h2>
          <p>
            {order.status}
            {order.diningSession?.table ? ` · table ${order.diningSession.table.tableNumber}` : ''}
            {' · '}{formatMoney(order.totalAmount)}
          </p>
          <ul>
            {order.items.map((item) => (
              <li key={item.id} className="row">
                <span>{item.quantity} × {item.itemName} · {item.status}</span>
                {canCook && item.status === 'PREPARING' && (
                  <button type="button" onClick={() => void run(() => markItemReady(token, item.id))}>Ready</button>
                )}
              </li>
            ))}
          </ul>
          {canCook && order.status === 'ORDER_PLACED' && (
            <button type="button" onClick={() => void run(() => startKitchenOrder(token, order.id))}>Start</button>
          )}
        </article>
      ))}
    </>
  )
}
