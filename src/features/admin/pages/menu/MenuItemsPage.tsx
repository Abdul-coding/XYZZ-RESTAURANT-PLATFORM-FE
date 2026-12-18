import { ImageOff, MoreHorizontal, Pencil, Plus, Trash2, UtensilsCrossed } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { formatMoney } from '@/api/money'
import type { MenuItem } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/controls'
import { Select } from '@/components/ui/input'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/menu'
import { DataTable, type DataTableColumn } from '@/components/domain/DataTable'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState, ErrorState } from '@/components/domain/States'
import { useScopedHref } from '@/components/shell/useScopedHref'
import { toast } from 'sonner'
import { formatRelative } from '@/lib/format'
import { BranchRequired } from '../../components/BranchRequired'
import { errorMessage } from '@/components/domain/States'
import { useMenu, useSetMenuItemAvailability } from '../../queries'
import { DeleteMenuItemDialog } from './DeleteMenuItemDialog'

type Row = MenuItem & { categoryName: string; categoryId: string }

function Items({ branchId }: { branchId: string }) {
  const { data = [], isLoading, isError, error, refetch } = useMenu(branchId)
  const availability = useSetMenuItemAvailability(branchId)
  const setAvailable = availability.mutate
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const scoped = useScopedHref()
  const category = params.get('category') ?? ''
  const [toDelete, setToDelete] = useState<Row | null>(null)

  const rows = useMemo<Row[]>(
    () => data.flatMap((c) => c.items.map((item) => ({ ...item, categoryName: c.name, categoryId: c.id }))).filter((row) => !category || row.categoryId === category),
    [data, category],
  )

  const columns = useMemo<DataTableColumn<Row>[]>(() => [
    {
      id: 'image', header: '', enableSorting: false, enableHiding: false,
      cell: ({ row }) => row.original.imageUrl
        ? <img src={row.original.imageUrl} alt="" className="size-9 rounded-md border object-cover" />
        : <div className="flex size-9 items-center justify-center rounded-md border bg-muted text-muted-foreground"><ImageOff className="size-4" /></div>,
    },
    { accessorKey: 'name', header: 'Name', cell: ({ row }) => <div><div className="font-medium">{row.original.name}</div>{row.original.description && <div className="line-clamp-1 max-w-xs text-xs text-muted-foreground">{row.original.description}</div>}</div> },
    { accessorKey: 'categoryName', header: 'Category' },
    { id: 'basePrice', header: 'Base price', accessorFn: (row) => Number(row.basePrice), meta: { align: 'right' }, cell: ({ row }) => formatMoney(row.original.basePrice), csv: (row) => Number(row.basePrice) },
    { id: 'variants', header: 'Variants', accessorFn: (row) => row.variants.length, meta: { align: 'right' } },
    { id: 'addonGroups', header: 'Add-on groups', accessorFn: (row) => row.addonGroups.length, meta: { align: 'right' } },
    {
      id: 'available', header: 'Available', accessorFn: (row) => row.isAvailable ?? true, enableSorting: false,
      cell: ({ row }) => (
        <span onClick={(event) => event.stopPropagation()}>
          <Switch
            checked={row.original.isAvailable ?? true}
            aria-label={`${row.original.name} available`}
            onCheckedChange={(checked) => setAvailable(
              { id: row.original.id, isAvailable: checked },
              { onError: (error) => toast.error(errorMessage(error)) },
            )}
          />
        </span>
      ),
    },
    { id: 'updatedAt', header: 'Updated', accessorFn: (row) => row.updatedAt ?? '', cell: ({ row }) => <span className="text-muted-foreground">{row.original.updatedAt ? formatRelative(row.original.updatedAt) : '—'}</span> },
    {
      id: 'actions', header: '', enableSorting: false, enableHiding: false,
      cell: ({ row }) => (
        <span onClick={(event) => event.stopPropagation()}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={`Actions for ${row.original.name}`}><MoreHorizontal /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => navigate(scoped(`/menu/items/${row.original.id}`))}><Pencil /> Edit</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-danger [&_svg]:text-danger" onSelect={() => setToDelete(row.original)}><Trash2 /> Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </span>
      ),
    },
  ], [setAvailable, navigate, scoped])

  if (isError) return <div className="rounded-lg border bg-card"><ErrorState error={error} onRetry={() => void refetch()} /></div>

  return (
    <>
    <DataTable
      id="menu-items"
      data={rows}
      columns={columns}
      loading={isLoading}
      rowId={(row) => row.id}
      searchPlaceholder="Search items…"
      exportName="menu-items"
      onRowClick={(row) => navigate(scoped(`/menu/items/${row.id}`))}
      toolbar={
        <Select
          value={category}
          onChange={(event) => setParams((current) => { const next = new URLSearchParams(current); if (event.target.value) next.set('category', event.target.value); else next.delete('category'); next.delete('page'); return next }, { replace: true })}
          className="h-8 w-44"
          aria-label="Filter by category"
        >
          <option value="">All categories</option>
          {data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
      }
      empty={<EmptyState icon={UtensilsCrossed} title="No menu items" description="Add your first item to start taking orders." action={<Button asChild size="sm"><Link to={scoped('/menu/items/new')}><Plus /> New item</Link></Button>} />}
    />
    <DeleteMenuItemDialog branchId={branchId} item={toDelete} onOpenChange={(open) => !open && setToDelete(null)} />
    </>
  )
}

export function MenuItemsPage() {
  const scoped = useScopedHref()
  return (
    <>
      <PageHeader
        title="Menu items"
        crumbs={[{ label: 'Menu' }, { label: 'Menu items' }]}
        description="Everything customers can order, with variants and add-ons."
        actions={<Button asChild><Link to={scoped('/menu/items/new')}><Plus /> New item</Link></Button>}
      />
      <BranchRequired what="menu management">{(branchId) => <Items branchId={branchId} />}</BranchRequired>
    </>
  )
}
