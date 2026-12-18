import { Ban, Trash2, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useScopedHref } from '@/components/shell/useScopedHref'
import { toast } from 'sonner'
import type { AdminCustomer } from '@/api/types'
import { formatMoney } from '@/api/money'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DataTable, type DataTableColumn } from '@/components/domain/DataTable'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState, ErrorState, errorMessage } from '@/components/domain/States'
import { formatDateTime } from '@/lib/format'
import { useAuth } from '@/lib/auth/auth'
import { can } from '@/lib/auth/permissions'
import { useBranchScope } from '@/lib/branch'
import { useAdminCustomers, useSetCustomerBlocked, useSoftDeleteCustomer } from '../../queries'

function customerLabel(customer: AdminCustomer) {
  return customer.name?.trim() || customer.phone || customer.email || 'this customer'
}

export function CustomersPage() {
  const navigate = useNavigate()
  const scoped = useScopedHref()
  const { staff } = useAuth()
  const role = staff?.user.role
  const canBlock = can(role, 'customers.block')
  const canDelete = can(role, 'customers.delete')
  const { branchId, isAll } = useBranchScope()
  const [params] = useSearchParams()
  const search = params.get('q')?.trim() || undefined
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1)
  const size = [25, 50, 100].includes(Number(params.get('size'))) ? Number(params.get('size')) : 25

  const customers = useAdminCustomers({
    branchId,
    search,
    page,
    size,
    enabled: Boolean(branchId) || isAll,
  })
  const setBlocked = useSetCustomerBlocked()
  const softDelete = useSoftDeleteCustomer()
  const [blockTarget, setBlockTarget] = useState<AdminCustomer | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AdminCustomer | null>(null)

  const columns = useMemo<DataTableColumn<AdminCustomer>[]>(() => [
    {
      id: 'name',
      header: 'Name',
      accessorFn: (customer) => customer.name ?? '',
      cell: ({ row }) => row.original.name?.trim() || <span className="text-muted-foreground">—</span>,
    },
    {
      id: 'phone',
      header: 'Phone',
      accessorFn: (customer) => customer.phone ?? '',
      cell: ({ row }) => row.original.phone ? <span className="font-mono text-xs">{row.original.phone}</span> : <span className="text-muted-foreground">—</span>,
    },
    {
      id: 'email',
      header: 'Email',
      accessorFn: (customer) => customer.email ?? '',
      cell: ({ row }) => row.original.email ?? <span className="text-muted-foreground">—</span>,
    },
    {
      id: 'status',
      header: 'Status',
      accessorFn: (customer) => customer.isBlocked ? 'Blocked' : 'Active',
      cell: ({ row }) => (
        <Badge tone={row.original.isBlocked ? 'danger' : 'success'} dot>
          {row.original.isBlocked ? 'Blocked' : 'Active'}
        </Badge>
      ),
    },
    {
      accessorKey: 'visits',
      header: 'Visits',
      cell: ({ row }) => <span className="tabular">{row.original.visits}</span>,
      meta: { align: 'right' },
    },
    {
      accessorKey: 'orders',
      header: 'Orders',
      cell: ({ row }) => <span className="tabular">{row.original.orders}</span>,
      meta: { align: 'right' },
    },
    {
      accessorKey: 'lifetimeSpend',
      header: 'Lifetime spend',
      cell: ({ row }) => <span className="tabular">{formatMoney(row.original.lifetimeSpend)}</span>,
      meta: { align: 'right' },
    },
    {
      id: 'lastVisit',
      header: 'Last visit',
      accessorFn: (customer) => customer.lastVisit ?? '',
      cell: ({ row }) => formatDateTime(row.original.lastVisit),
    },
    {
      accessorKey: 'complaints',
      header: 'Complaints',
      cell: ({ row }) => (
        row.original.complaints > 0
          ? <span className="tabular">{row.original.complaints}</span>
          : <span className="text-muted-foreground">—</span>
      ),
      meta: { align: 'right' },
    },
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => {
        const customer = row.original
        if (!canBlock && !canDelete) return null
        return (
          <div className="flex justify-end gap-1" onClick={(event) => event.stopPropagation()}>
            {canBlock ? (
              <Button variant="secondary" size="sm" onClick={() => setBlockTarget(customer)}>
                {customer.isBlocked ? null : <Ban />}
                {customer.isBlocked ? 'Unblock' : 'Block'}
              </Button>
            ) : null}
            {canDelete ? (
              <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => setDeleteTarget(customer)}>
                <Trash2 />
                Delete
              </Button>
            ) : null}
          </div>
        )
      },
    },
  ], [canBlock, canDelete])

  return (
    <>
      <PageHeader
        title="Customers"
        crumbs={[{ label: 'Customers & feedback' }, { label: 'Customers' }]}
        description="Everyone who identified at checkout, with visits, spend, and complaints. Block stops checkout; delete hides the customer and frees their phone or email."
      />
      {customers.isError ? (
        <div className="rounded-lg border bg-card"><ErrorState error={customers.error} onRetry={() => void customers.refetch()} /></div>
      ) : (
        <DataTable
          id="customers"
          data={customers.data?.items ?? []}
          columns={columns}
          loading={customers.isLoading}
          total={customers.data?.total}
          rowId={(customer) => customer.id}
          onRowClick={(customer) => navigate(scoped(`/customers/${customer.id}`))}
          searchPlaceholder="Search name, phone, or email…"
          manualFiltering
          exportName="customers"
          empty={<EmptyState icon={Users} title="No customers yet" description="Customers appear here after they identify at checkout." />}
        />
      )}

      <Dialog open={Boolean(blockTarget)} onOpenChange={(open) => !open && setBlockTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {blockTarget?.isBlocked ? 'Unblock' : 'Block'} {blockTarget ? customerLabel(blockTarget) : 'this customer'}?
            </DialogTitle>
            <DialogDescription>
              {blockTarget?.isBlocked
                ? 'They will be able to identify and check out again at any branch.'
                : 'This applies across every branch. They can still browse the menu and finish kitchen tickets already in progress, but they cannot identify or check out.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setBlockTarget(null)}>Cancel</Button>
            <Button
              variant={blockTarget?.isBlocked ? 'default' : 'destructive'}
              disabled={setBlocked.isPending}
              onClick={() => {
                if (!blockTarget) return
                const blocked = !blockTarget.isBlocked
                setBlocked.mutate(
                  { id: blockTarget.id, blocked },
                  {
                    onSuccess: () => {
                      toast.success(blocked ? `${customerLabel(blockTarget)} is blocked` : `${customerLabel(blockTarget)} is unblocked`)
                      setBlockTarget(null)
                    },
                    onError: (error) => toast.error(errorMessage(error)),
                  },
                )
              }}
            >
              {blockTarget?.isBlocked ? 'Unblock' : 'Block'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete {deleteTarget ? customerLabel(deleteTarget) : 'this customer'}?</DialogTitle>
            <DialogDescription>
              This hides them from the customers list and frees their phone and email so they can register again as a new customer. Past orders stay in history. This cannot be undone from the dashboard.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={softDelete.isPending}
              onClick={() => {
                if (!deleteTarget) return
                softDelete.mutate(deleteTarget.id, {
                  onSuccess: () => {
                    toast.success(`${customerLabel(deleteTarget)} deleted`)
                    setDeleteTarget(null)
                  },
                  onError: (error) => toast.error(errorMessage(error)),
                })
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
