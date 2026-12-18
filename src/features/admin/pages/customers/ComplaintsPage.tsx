import { MessageSquareWarning } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useScopedHref } from '@/components/shell/useScopedHref'
import type { AdminComplaint } from '@/api/types'
import { DataTable, type DataTableColumn } from '@/components/domain/DataTable'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState, ErrorState } from '@/components/domain/States'
import { StatusBadge, humanize } from '@/components/domain/StatusBadge'
import { AgeTimer } from '@/components/domain/bits'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/controls'
import { formatDateTime } from '@/lib/format'
import { useBranchScope } from '@/lib/branch'
import { useAdminComplaints } from '../../queries'

const statuses = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const
type Status = (typeof statuses)[number]

const columns: DataTableColumn<AdminComplaint>[] = [
  {
    accessorKey: 'createdAt',
    header: 'Raised at',
    cell: ({ row }) => formatDateTime(row.original.createdAt),
  },
  {
    id: 'order',
    header: 'Order #',
    accessorFn: (row) => row.order.orderNumber,
    cell: ({ row }) => <span className="font-mono text-xs">{row.original.order.orderNumber}</span>,
  },
  {
    id: 'table',
    header: 'Table',
    accessorFn: (row) => row.order.diningSession?.table?.tableNumber ?? '',
    cell: ({ row }) => row.original.order.diningSession?.table?.tableNumber ?? '—',
  },
  {
    id: 'customer',
    header: 'Customer',
    accessorFn: (row) => row.order.customer?.name ?? row.order.customer?.phone ?? '',
    cell: ({ row }) => row.original.order.customer?.name?.trim()
      || row.original.order.customer?.phone
      || <span className="text-muted-foreground">—</span>,
  },
  {
    accessorKey: 'category',
    header: 'Category',
    cell: ({ row }) => humanize(row.original.category),
  },
  {
    id: 'snippet',
    header: 'Snippet',
    accessorFn: (row) => row.description,
    cell: ({ row }) => <span className="line-clamp-1 max-w-[28ch] text-muted-foreground">{row.original.description}</span>,
  },
  {
    id: 'age',
    header: 'Age',
    enableSorting: false,
    cell: ({ row }) => <AgeTimer since={row.original.createdAt} />,
  },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => <StatusBadge kind="complaint" value={row.original.status} />,
  },
]

export function ComplaintsPage() {
  const navigate = useNavigate()
  const scoped = useScopedHref()
  const { branchId, isAll } = useBranchScope()
  const [params, setParams] = useSearchParams()
  const status = statuses.includes(params.get('status') as Status) ? params.get('status') as Status : ''
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1)
  const size = [25, 50, 100].includes(Number(params.get('size'))) ? Number(params.get('size')) : 25

  const complaints = useAdminComplaints({
    branchId,
    status: status || undefined,
    page,
    size,
    enabled: Boolean(branchId) || isAll,
  })

  const setStatus = (next: string) => {
    setParams((current) => {
      const nextParams = new URLSearchParams(current)
      if (!next || next === 'all') nextParams.delete('status')
      else nextParams.set('status', next)
      nextParams.delete('page')
      return nextParams
    })
  }

  return (
    <>
      <PageHeader
        title="Complaints"
        crumbs={[{ label: 'Customers & feedback' }, { label: 'Complaints' }]}
        description="The customer dispute queue and the main input to refunds."
      />
      <div className="mb-4">
        <Tabs value={status || 'all'} onValueChange={setStatus}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="OPEN">Open</TabsTrigger>
            <TabsTrigger value="IN_PROGRESS">In progress</TabsTrigger>
            <TabsTrigger value="RESOLVED">Resolved</TabsTrigger>
            <TabsTrigger value="CLOSED">Closed</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      {complaints.isError ? (
        <div className="rounded-lg border bg-card"><ErrorState error={complaints.error} onRetry={() => void complaints.refetch()} /></div>
      ) : (
        <DataTable
          id="complaints"
          data={complaints.data?.items ?? []}
          columns={columns}
          loading={complaints.isLoading}
          total={complaints.data?.total}
          rowId={(row) => row.id}
          onRowClick={(row) => navigate(scoped(`/complaints/${row.id}`))}
          searchPlaceholder="Search this page…"
          exportName="complaints"
          empty={<EmptyState icon={MessageSquareWarning} title="No complaints" description="Customer complaints for this branch will show up here." />}
        />
      )}
    </>
  )
}
