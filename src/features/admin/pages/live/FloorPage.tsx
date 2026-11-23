import { LayoutGrid } from 'lucide-react'
import { useState } from 'react'
import { formatMoney } from '@/api/money'
import type { RestaurantTable } from '@/api/types'
import { Skeleton } from '@/components/ui/controls'
import { AgeTimer } from '@/components/domain/bits'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState, ErrorState } from '@/components/domain/States'
import { StatusBadge } from '@/components/domain/StatusBadge'
import { useBranchScope } from '@/lib/branch'
import { cn } from '@/lib/utils'
import { BranchRequired } from '../../components/BranchRequired'
import { TableSheet } from '../../components/TableSheet'
import { useKitchenOrders, useTables } from '../../queries'

function Floor({ branchId }: { branchId: string }) {
  const { branch } = useBranchScope()
  const tables = useTables(branchId)
  const orders = useKitchenOrders(branchId)
  const [selected, setSelected] = useState<RestaurantTable | null>(null)

  const ordersFor = (table: RestaurantTable) =>
    (orders.data ?? []).filter((order) => order.diningSession?.table?.tableNumber === table.tableNumber)

  const sorted = [...(tables.data ?? [])].sort((a, b) => a.tableNumber - b.tableNumber)
  const counts = {
    AVAILABLE: sorted.filter((table) => table.status === 'AVAILABLE').length,
    OCCUPIED: sorted.filter((table) => table.status === 'OCCUPIED').length,
    OUT_OF_SERVICE: sorted.filter((table) => table.status === 'OUT_OF_SERVICE').length,
  }

  if (tables.isError) return <div className="rounded-lg border bg-card"><ErrorState error={tables.error} onRetry={() => void tables.refetch()} /></div>

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        {(Object.keys(counts) as (keyof typeof counts)[]).map((status) => (
          <span key={status} className="inline-flex items-center gap-2 rounded-md border bg-card px-2.5 py-1.5 text-sm">
            <StatusBadge kind="table" value={status} />
            <span className="tabular font-medium">{counts[status]}</span>
          </span>
        ))}
      </div>

      {tables.isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-32" />)}</div>
      ) : sorted.length === 0 ? (
        <div className="rounded-lg border bg-card"><EmptyState icon={LayoutGrid} title="No tables yet" description="Add tables in Restaurant setup → Tables & QR." /></div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {sorted.map((table) => {
            const active = ordersFor(table)
            const ready = active.some((order) => order.items.some((item) => item.status === 'READY'))
            const spend = active.reduce((sum, order) => sum + Number(order.totalAmount), 0)
            const oldest = [...active].sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0]
            return (
              <button
                key={table.id}
                type="button"
                onClick={() => setSelected(table)}
                className={cn(
                  'flex h-32 flex-col justify-between rounded-lg border bg-card p-3 text-left shadow-xs transition-colors hover:border-foreground/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
                  table.status === 'OCCUPIED' && 'border-info/40 bg-info-subtle/40',
                  table.status === 'OUT_OF_SERVICE' && 'opacity-60',
                )}
              >
                <div className="flex items-start justify-between">
                  <span className="text-2xl font-semibold tracking-tight">{table.tableNumber}</span>
                  {oldest && <AgeTimer since={oldest.createdAt} />}
                </div>
                <div className="grid gap-1.5">
                  {active.length > 0 && <span className="tabular text-xs text-muted-foreground">{active.length} active · {formatMoney(spend)}</span>}
                  <div className="flex flex-wrap items-center gap-1">
                    <StatusBadge kind="table" value={table.status} />
                    {ready && <span className="rounded-full bg-success-subtle px-1.5 py-0.5 text-[10px] font-medium text-success">Items ready</span>}
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      )}

      <TableSheet table={selected} orders={selected ? ordersFor(selected) : []} branchCode={branch?.code} onOpenChange={(open) => !open && setSelected(null)} />
    </>
  )
}

export function FloorPage() {
  return (
    <>
      <PageHeader
        title="Floor & tables"
        crumbs={[{ label: 'Live operations' }, { label: 'Floor & tables' }]}
        description="Every table's state at a glance. Select a table for its QR code and active orders."
      />
      <BranchRequired what="the floor view">{(branchId) => <Floor branchId={branchId} />}</BranchRequired>
    </>
  )
}
