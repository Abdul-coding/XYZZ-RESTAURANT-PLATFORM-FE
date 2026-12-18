import { Ban, Loader2, UserRoundCheck, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import type { WaiterBoardEntry, WaiterStatus } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select } from '@/components/ui/input'
import { KpiCard } from '@/components/domain/KpiCard'
import { DataTable, type DataTableColumn } from '@/components/domain/DataTable'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState, ErrorState, errorMessage } from '@/components/domain/States'
import { StatusBadge } from '@/components/domain/StatusBadge'
import { formatRelative } from '@/lib/format'
import { useBranchScope } from '@/lib/branch'
import { useBranchWaiters, useSetWaiterStatus } from '../../queries'

const statuses: WaiterStatus[] = ['IDLE', 'ENGAGED', 'OFFLINE']

function fullName(waiter: WaiterBoardEntry) {
  return [waiter.firstName, waiter.lastName].filter(Boolean).join(' ')
}

export function WaiterStatusPage() {
  const { branchId, isAll } = useBranchScope()
  const waiters = useBranchWaiters(branchId)
  const update = useSetWaiterStatus()
  const [status, setStatus] = useState<WaiterStatus | ''>('')
  const [target, setTarget] = useState<WaiterBoardEntry | null>(null)
  const rows = waiters.data ?? []
  const visible = status ? rows.filter((waiter) => waiter.waiterStatus === status) : rows
  const average = rows.length ? rows.reduce((sum, waiter) => sum + waiter.activeOrders, 0) / rows.length : 0
  const count = (value: WaiterStatus) => rows.filter((waiter) => waiter.waiterStatus === value).length

  const columns = useMemo<DataTableColumn<WaiterBoardEntry>[]>(() => [
    { id: 'name', header: 'Waiter', accessorFn: fullName, cell: ({ row }) => <span className="font-medium">{fullName(row.original)}</span> },
    { accessorKey: 'waiterStatus', header: 'Status', cell: ({ row }) => <StatusBadge kind="waiter" value={row.original.waiterStatus} /> },
    {
      accessorKey: 'activeOrders',
      header: 'Active orders',
      cell: ({ row }) => {
        const busy = rows.length > 1 && row.original.activeOrders > 0 && row.original.activeOrders >= average + 2
        return (
          <span className="tabular">
            {row.original.activeOrders}
            {busy && <span className="ml-2 text-xs text-warning">Above average</span>}
          </span>
        )
      },
    },
    { accessorKey: 'pendingBills', header: 'Payments to collect', cell: ({ row }) => <span className="tabular">{row.original.pendingBills}</span> },
    { id: 'lastAssignedAt', header: 'Last assigned', accessorFn: (waiter) => waiter.lastAssignedAt ?? '', cell: ({ row }) => <span className="text-muted-foreground">{formatRelative(row.original.lastAssignedAt)}</span> },
    { id: 'lastIdleAt', header: 'Last idle', accessorFn: (waiter) => waiter.lastIdleAt ?? '', cell: ({ row }) => <span className="text-muted-foreground">{formatRelative(row.original.lastIdleAt)}</span> },
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => (
        <Button variant="secondary" size="sm" onClick={() => setTarget(row.original)}>
          {row.original.waiterStatus === 'OFFLINE' ? 'Set available' : 'Set offline'}
        </Button>
      ),
    },
  ], [average, rows.length])

  return (
    <>
      <PageHeader
        title="Waiter status"
        crumbs={[{ label: 'Staff', to: '/staff' }, { label: 'Waiter status' }]}
        description="Live board of waiters: idle, engaged, or offline, with active orders and payments to collect."
      />
      {isAll || !branchId ? (
        <div className="rounded-lg border bg-card">
          <EmptyState icon={UserRoundCheck} title="Choose a branch" description="Waiter status is shown for one branch at a time. Pick a branch from the switcher above." />
        </div>
      ) : waiters.isError ? (
        <div className="rounded-lg border bg-card"><ErrorState error={waiters.error} onRetry={() => void waiters.refetch()} /></div>
      ) : (
        <>
          <section className="mb-6 grid gap-4 sm:grid-cols-3">
            <KpiCard label="Idle" icon={UserRoundCheck} value={count('IDLE')} loading={waiters.isLoading} hint="Ready for the next order" />
            <KpiCard label="Engaged" icon={Users} value={count('ENGAGED')} loading={waiters.isLoading} hint="Carrying open orders" />
            <KpiCard label="Offline" icon={Ban} value={count('OFFLINE')} loading={waiters.isLoading} hint="Off the floor for this shift" />
          </section>
          <DataTable
            id="waiters"
            data={visible}
            columns={columns}
            loading={waiters.isLoading}
            rowId={(waiter) => waiter.id}
            searchPlaceholder="Search waiter…"
            exportName="waiters"
            toolbar={
              <Select value={status} onChange={(event) => setStatus(event.target.value as WaiterStatus | '')} className="h-8 w-36" aria-label="Filter by status">
                <option value="">Any status</option>
                {statuses.map((option) => <option key={option} value={option}>{option === 'IDLE' ? 'Idle' : option === 'ENGAGED' ? 'Engaged' : 'Offline'}</option>)}
              </Select>
            }
            empty={<EmptyState icon={UserRoundCheck} title="No waiters in this branch" description="Create a waiter from Staff. They show up here as idle." />}
          />
        </>
      )}
      <Dialog open={Boolean(target)} onOpenChange={(open) => !open && setTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{target?.waiterStatus === 'OFFLINE' ? 'Set available' : 'Set offline'} {target ? fullName(target) : ''}?</DialogTitle>
            <DialogDescription>
              {target?.waiterStatus === 'OFFLINE'
                ? 'They can receive new orders again. If they still have open orders, they stay engaged until those are finished.'
                : 'They will not receive new orders. Open orders and payments to collect stay with them.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setTarget(null)}>Cancel</Button>
            <Button
              disabled={update.isPending}
              onClick={() => {
                if (!target) return
                const waiterStatus = target.waiterStatus === 'OFFLINE' ? 'IDLE' : 'OFFLINE'
                update.mutate({ id: target.id, waiterStatus }, {
                  onSuccess: (result) => {
                    const name = fullName(target)
                    toast.success(result.waiterStatus === 'ENGAGED' ? `${name} is available and still engaged` : result.waiterStatus === 'OFFLINE' ? `${name} is offline` : `${name} is idle`)
                    setTarget(null)
                  },
                  onError: (error) => toast.error(errorMessage(error)),
                })
              }}
            >
              {update.isPending && <Loader2 className="animate-spin" />}
              {target?.waiterStatus === 'OFFLINE' ? 'Set available' : 'Set offline'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
