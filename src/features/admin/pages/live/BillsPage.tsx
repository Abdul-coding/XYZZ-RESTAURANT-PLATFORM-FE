import { FileClock, IndianRupee, ReceiptText } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import type { AdminBill } from '@/api/types'
import { formatMoney } from '@/api/money'
import { DataTable, type DataTableColumn } from '@/components/domain/DataTable'
import { KpiCard } from '@/components/domain/KpiCard'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState, ErrorState, errorMessage } from '@/components/domain/States'
import { StatusBadge, humanize } from '@/components/domain/StatusBadge'
import { AgeTimer } from '@/components/domain/bits'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select } from '@/components/ui/input'
import { minutesSince } from '@/lib/format'
import { useBranchScope } from '@/lib/branch'
import { cn } from '@/lib/utils'
import { useAdminBills, useBranchWaiters, useCancelAdminBill, useReassignAdminBill } from '../../queries'

const channels = ['ONLINE', 'PAY_AT_TABLE', 'WAITER_ASSISTED'] as const
const BILL_WARNING_MINUTES = 10

function personName(person: AdminBill['customer'] | AdminBill['collectorWaiter']) {
  if (!person) return null
  if ('firstName' in person) return [person.firstName, person.lastName].filter(Boolean).join(' ') || null
  return person.name?.trim() || person.phone || person.email || null
}

const columns: DataTableColumn<AdminBill>[] = [
  {
    id: 'table',
    header: 'Table',
    accessorFn: (row) => row.diningSession?.table?.tableNumber ?? '',
    cell: ({ row }) => {
      const waiting = minutesSince(row.original.createdAt)
      return (
        <span className={cn(waiting >= BILL_WARNING_MINUTES && 'font-medium text-warning')}>
          {row.original.diningSession?.table ? `Table ${row.original.diningSession.table.tableNumber}` : '—'}
        </span>
      )
    },
  },
  {
    id: 'customer',
    header: 'Customer',
    accessorFn: (row) => personName(row.customer) ?? '',
    cell: ({ row }) => personName(row.original.customer) ?? <span className="text-muted-foreground">—</span>,
  },
  {
    accessorKey: 'totalAmount',
    header: 'Amount',
    cell: ({ row }) => <span className="tabular">{formatMoney(row.original.totalAmount)}</span>,
    meta: { align: 'right' },
  },
  {
    accessorKey: 'channel',
    header: 'Channel',
    cell: ({ row }) => humanize(row.original.channel),
  },
  {
    id: 'collector',
    header: 'Collector',
    accessorFn: (row) => personName(row.collectorWaiter) ?? '',
    cell: ({ row }) => personName(row.original.collectorWaiter) ?? <span className="text-muted-foreground">Unassigned</span>,
  },
  {
    id: 'waiting',
    header: 'Waiting',
    enableSorting: false,
    cell: ({ row }) => <AgeTimer since={row.original.createdAt} />,
  },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => <StatusBadge kind="paymentIntent" value={row.original.status} />,
  },
]

export function BillsPage() {
  const { branchId, isAll } = useBranchScope()
  const [params, setParams] = useSearchParams()
  const [reassignId, setReassignId] = useState<string | null>(null)
  const [waiterId, setWaiterId] = useState('')
  const waiters = useBranchWaiters(branchId)
  const cancelBill = useCancelAdminBill()
  const reassignBill = useReassignAdminBill()
  const channel = channels.includes(params.get('channel') as (typeof channels)[number])
    ? params.get('channel')!
    : ''
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1)
  const size = [25, 50, 100].includes(Number(params.get('size'))) ? Number(params.get('size')) : 25

  const bills = useAdminBills({
    branchId,
    status: 'PAYMENT_PENDING',
    page,
    size,
    enabled: Boolean(branchId) || isAll,
  })

  const items = (bills.data?.items ?? []).filter((bill) => !channel || bill.channel === channel)
  const amountPending = items.reduce((sum, bill) => sum + Number(bill.totalAmount), 0)
  const oldest = items.reduce<string | null>((oldestAt, bill) => {
    if (!oldestAt || bill.createdAt < oldestAt) return bill.createdAt
    return oldestAt
  }, null)

  const tableColumns = useMemo<DataTableColumn<AdminBill>[]>(() => [
    ...columns,
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => (
        <div className="flex justify-end gap-1" onClick={(event) => event.stopPropagation()}>
          <Button
            variant="secondary"
            size="sm"
            disabled={!branchId || cancelBill.isPending}
            onClick={() => {
              if (!branchId) {
                toast.error('Choose a branch before reassigning')
                return
              }
              setWaiterId('')
              setReassignId(row.original.id)
            }}
          >
            Reassign
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={cancelBill.isPending}
            onClick={() => {
              cancelBill.mutate(row.original.id, {
                onSuccess: () => toast.success('Bill cancelled'),
                onError: (error) => toast.error(errorMessage(error)),
              })
            }}
          >
            Cancel
          </Button>
        </div>
      ),
    },
  ], [branchId, cancelBill])

  return (
    <>
      <PageHeader
        title="Payments to collect"
        crumbs={[{ label: 'Live operations' }, { label: 'Payments to collect' }]}
        description="Pay-at-table and assisted bills waiting for a waiter to collect. Rows older than 10 minutes are highlighted."
      />
      <section aria-label="Bill metrics" className="mb-4 grid gap-4 sm:grid-cols-3">
        <KpiCard label="Payments waiting" icon={ReceiptText} loading={bills.isLoading} value={bills.data?.total ?? 0} hint="Payment pending" />
        <KpiCard label="Amount pending" icon={IndianRupee} loading={bills.isLoading} value={formatMoney(amountPending)} hint="This page" />
        <KpiCard
          label="Oldest bill"
          icon={FileClock}
          loading={bills.isLoading}
          value={oldest ? <AgeTimer since={oldest} /> : '—'}
          hint={oldest ? 'Still waiting' : 'None'}
        />
      </section>
      {bills.isError ? (
        <div className="rounded-lg border bg-card"><ErrorState error={bills.error} onRetry={() => void bills.refetch()} /></div>
      ) : (
        <DataTable
          id="bills"
          data={items}
          columns={tableColumns}
          loading={bills.isLoading}
          total={channel ? items.length : bills.data?.total}
          rowId={(row) => row.id}
          searchPlaceholder="Search this page…"
          exportName="pending-bills"
          toolbar={(
            <Select
              value={channel}
              onChange={(event) => {
                setParams((current) => {
                  const next = new URLSearchParams(current)
                  if (event.target.value) next.set('channel', event.target.value)
                  else next.delete('channel')
                  next.delete('page')
                  return next
                })
              }}
              className="h-8 w-44"
              aria-label="Filter by channel"
            >
              <option value="">Any channel</option>
              {channels.map((option) => <option key={option} value={option}>{humanize(option)}</option>)}
            </Select>
          )}
          empty={<EmptyState icon={ReceiptText} title="No payments to collect" description="Nothing waiting for collection right now." />}
        />
      )}
      <Dialog open={Boolean(reassignId)} onOpenChange={(open) => !open && setReassignId(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reassign bill</DialogTitle>
            <DialogDescription>Move this pending bill to another waiter at the selected branch.</DialogDescription>
          </DialogHeader>
          <Select value={waiterId} onChange={(event) => setWaiterId(event.target.value)} aria-label="Waiter">
            <option value="">Choose a waiter</option>
            {(waiters.data ?? []).map((waiter) => (
              <option key={waiter.userId} value={waiter.userId}>
                {waiter.firstName} {waiter.lastName ?? ''} · {humanize(waiter.waiterStatus)}
              </option>
            ))}
          </Select>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setReassignId(null)}>Close</Button>
            <Button
              disabled={!waiterId || reassignBill.isPending}
              onClick={() => {
                if (!reassignId || !waiterId) return
                reassignBill.mutate(
                  { id: reassignId, waiterId },
                  {
                    onSuccess: () => {
                      toast.success('Bill reassigned')
                      setReassignId(null)
                    },
                    onError: (error) => toast.error(errorMessage(error)),
                  },
                )
              }}
            >
              Reassign
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
