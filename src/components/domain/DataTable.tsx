import {
  flexRender, getCoreRowModel, getFilteredRowModel, getPaginationRowModel, getSortedRowModel,
  useReactTable, type ColumnDef, type SortingState, type VisibilityState,
} from '@tanstack/react-table'
import {
  ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Columns3, Download, Rows3, Rows4, Search, SearchX,
} from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/controls'
import { Input, Select } from '@/components/ui/input'
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuTrigger, Tip,
} from '@/components/ui/menu'
import { useLocalStorage } from '@/lib/hooks'
import { cn, toCsv } from '@/lib/utils'
import { EmptyState } from './States'

export type DataTableColumn<T> = ColumnDef<T, unknown> & {
  /** Plain value used for CSV export. */
  csv?: (row: T) => unknown
}

const PAGE_SIZES = [25, 50, 100]

export function DataTable<T>({
  id,
  data,
  columns,
  loading,
  searchPlaceholder = 'Search…',
  onRowClick,
  toolbar,
  empty,
  exportName,
  rowId,
  total,
  manualFiltering = false,
}: {
  /** Stable key used to remember column visibility and density. */
  id: string
  data: T[]
  columns: DataTableColumn<T>[]
  loading?: boolean
  searchPlaceholder?: string
  onRowClick?: (row: T) => void
  toolbar?: ReactNode
  empty?: ReactNode
  exportName?: string
  rowId?: (row: T) => string
  /** Server-side result count. The rows passed in are already one page. */
  total?: number
  /** When true, the search box only updates `q` for the parent to query the server. */
  manualFiltering?: boolean
}) {
  const [params, setParams] = useSearchParams()
  const [visibility, setVisibility] = useLocalStorage<VisibilityState>(`xyzz.table.${id}.columns`, {})
  const [density, setDensity] = useLocalStorage<'comfortable' | 'compact'>('xyzz.table.density', 'comfortable')
  const [localSearch, setLocalSearch] = useState(params.get('q') ?? '')

  const search = params.get('q') ?? ''
  const sortParam = params.get('sort')
  const sorting: SortingState = sortParam
    ? [{ id: sortParam.replace(/^-/, ''), desc: sortParam.startsWith('-') }]
    : []
  const pageSize = PAGE_SIZES.includes(Number(params.get('size'))) ? Number(params.get('size')) : 25
  const pageIndex = Math.max(0, Number(params.get('page') ?? 1) - 1)

  const update = (patch: Record<string, string | null>) => {
    setParams((current) => {
      const next = new URLSearchParams(current)
      for (const [key, value] of Object.entries(patch)) {
        if (value === null || value === '') next.delete(key)
        else next.set(key, value)
      }
      return next
    }, { replace: true })
  }

  const table = useReactTable({
    data,
    columns,
    getRowId: rowId ? (row) => rowId(row) : undefined,
    state: { sorting, globalFilter: search, columnVisibility: visibility, pagination: { pageIndex, pageSize } },
    onSortingChange: (updater) => {
      const next = typeof updater === 'function' ? updater(sorting) : updater
      const first = next[0]
      update({ sort: first ? `${first.desc ? '-' : ''}${first.id}` : null, page: null })
    },
    onColumnVisibilityChange: (updater) => setVisibility(typeof updater === 'function' ? updater(visibility) : updater),
    onPaginationChange: (updater) => {
      const next = typeof updater === 'function' ? updater({ pageIndex, pageSize }) : updater
      update({ page: next.pageIndex ? String(next.pageIndex + 1) : null, size: next.pageSize === 25 ? null : String(next.pageSize) })
    },
    onGlobalFilterChange: (value: string) => update({ q: value || null, page: null }),
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    manualPagination: total !== undefined,
    manualFiltering,
    pageCount: total === undefined ? undefined : Math.max(1, Math.ceil(total / pageSize)),
  })

  const filteredCount = total ?? table.getFilteredRowModel().rows.length
  const pageCount = Math.max(1, table.getPageCount())
  const rows = table.getRowModel().rows
  const cellPad = density === 'compact' ? 'py-1.5' : 'py-2.5'

  const exportCsv = () => {
    const visible = columns.filter((column) => {
      const key = column.id ?? ('accessorKey' in column ? String(column.accessorKey) : '')
      return visibility[key] !== false
    })
    const csvRows = table.getFilteredRowModel().rows.map((row) => {
      const record: Record<string, unknown> = {}
      for (const column of visible) {
        const key = column.id ?? ('accessorKey' in column ? String(column.accessorKey) : '')
        if (!key || key === 'actions' || key === 'password') continue
        const header = typeof column.header === 'string' ? column.header : key
        record[header] = column.csv ? column.csv(row.original) : row.getValue(key)
      }
      return record
    })
    const blob = new Blob([toCsv(csvRows)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${exportName ?? id}-${new Date().toISOString().slice(0, 10)}.csv`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const hideable = useMemo(() => table.getAllLeafColumns().filter((column) => column.getCanHide()), [table, columns])

  return (
    <div className="overflow-hidden rounded-lg border bg-card shadow-xs">
      <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2.5">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={localSearch}
            onChange={(event) => {
              setLocalSearch(event.target.value)
              table.setGlobalFilter(event.target.value)
            }}
            placeholder={searchPlaceholder}
            aria-label="Search table"
            className="h-8 pl-8"
          />
        </div>
        {toolbar}
        <div className="ml-auto flex items-center gap-1">
          <Tip content={density === 'compact' ? 'Comfortable rows' : 'Compact rows'}>
            <Button variant="ghost" size="icon-sm" onClick={() => setDensity(density === 'compact' ? 'comfortable' : 'compact')} aria-label="Toggle row density">
              {density === 'compact' ? <Rows3 /> : <Rows4 />}
            </Button>
          </Tip>
          <DropdownMenu>
            <Tip content="Columns">
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label="Choose columns"><Columns3 /></Button>
              </DropdownMenuTrigger>
            </Tip>
            <DropdownMenuContent>
              <DropdownMenuLabel>Visible columns</DropdownMenuLabel>
              {hideable.map((column) => (
                <DropdownMenuCheckboxItem
                  key={column.id}
                  checked={column.getIsVisible()}
                  onCheckedChange={(checked) => column.toggleVisibility(Boolean(checked))}
                  onSelect={(event) => event.preventDefault()}
                >
                  {typeof column.columnDef.header === 'string' ? column.columnDef.header : column.id}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Tip content="Export CSV">
            <Button variant="ghost" size="icon-sm" onClick={exportCsv} disabled={!filteredCount} aria-label="Export CSV"><Download /></Button>
          </Tip>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 z-10 bg-muted/60 backdrop-blur">
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id} className="border-b">
                {group.headers.map((header) => {
                  const sorted = header.column.getIsSorted()
                  const meta = header.column.columnDef.meta as { align?: 'right' } | undefined
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                      className={cn('whitespace-nowrap px-3 py-2 text-left text-xs font-medium text-muted-foreground', meta?.align === 'right' && 'text-right')}
                    >
                      {header.isPlaceholder ? null : header.column.getCanSort() ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className={cn('inline-flex items-center gap-1 hover:text-foreground', meta?.align === 'right' && 'flex-row-reverse')}
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {sorted === 'asc' ? <ArrowUp className="size-3" /> : sorted === 'desc' ? <ArrowDown className="size-3" /> : <ChevronsUpDown className="size-3 opacity-40" />}
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </th>
                  )
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {loading
              ? Array.from({ length: 6 }, (_, index) => (
                  <tr key={index} className="border-b last:border-0">
                    {table.getVisibleLeafColumns().map((column) => (
                      <td key={column.id} className={cn('px-3', cellPad)}><Skeleton className="h-4 w-full max-w-40" /></td>
                    ))}
                  </tr>
                ))
              : rows.map((row) => (
                  <tr
                    key={row.id}
                    onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                    onKeyDown={onRowClick ? (event) => { if (event.key === 'Enter') onRowClick(row.original) } : undefined}
                    tabIndex={onRowClick ? 0 : undefined}
                    className={cn('border-b transition-colors last:border-0 hover:bg-muted/40', onRowClick && 'cursor-pointer focus-visible:bg-muted/60 focus-visible:outline-none')}
                  >
                    {row.getVisibleCells().map((cell) => {
                      const meta = cell.column.columnDef.meta as { align?: 'right' } | undefined
                      return (
                        <td key={cell.id} className={cn('px-3 align-middle', cellPad, meta?.align === 'right' && 'tabular text-right')}>
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      )
                    })}
                  </tr>
                ))}
          </tbody>
        </table>
        {!loading && rows.length === 0 && (
          search
            ? <EmptyState icon={SearchX} title="No matching results" description={`Nothing matches “${search}”.`} action={<Button variant="secondary" size="sm" onClick={() => { setLocalSearch(''); update({ q: null }) }}>Clear search</Button>} />
            : empty ?? <EmptyState icon={SearchX} title="Nothing here yet" />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t px-3 py-2 text-[13px] text-muted-foreground">
        <span className="tabular">
          {filteredCount === 0 ? '0 results' : `${pageIndex * pageSize + 1}–${Math.min(filteredCount, (pageIndex + 1) * pageSize)} of ${filteredCount}`}
        </span>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2">
            Rows
            <Select value={pageSize} onChange={(event) => table.setPageSize(Number(event.target.value))} className="h-7 w-[72px] text-[13px]">
              {PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
            </Select>
          </label>
          <span className="tabular">Page {Math.min(pageIndex + 1, pageCount)} of {pageCount}</span>
          <div className="flex gap-1">
            <Button variant="secondary" size="icon-sm" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} aria-label="Previous page"><ChevronLeft /></Button>
            <Button variant="secondary" size="icon-sm" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} aria-label="Next page"><ChevronRight /></Button>
          </div>
        </div>
      </div>
    </div>
  )
}
