import { zodResolver } from '@hookform/resolvers/zod'
import { Download, LayoutGrid, List, Loader2, Plus, Printer, QrCode } from 'lucide-react'
import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useForm } from 'react-hook-form'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import type { RestaurantTable } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Checkbox, Segmented, Skeleton } from '@/components/ui/controls'
import { Dialog, DialogDescription, DialogTitle, SheetBody, SheetContent, SheetFooter, SheetHeader } from '@/components/ui/dialog'
import { Field, Input } from '@/components/ui/input'
import { Tip } from '@/components/ui/menu'
import { CopyButton } from '@/components/domain/bits'
import { DataTable, type DataTableColumn } from '@/components/domain/DataTable'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState, ErrorState, errorMessage } from '@/components/domain/States'
import { StatusBadge } from '@/components/domain/StatusBadge'
import { useBranchScope } from '@/lib/branch'
import { formatDateTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import { BranchRequired } from '../../components/BranchRequired'
import { QrImage } from '../../components/QrImage'
import { TableSheet, useQrDownload } from '../../components/TableSheet'
import { useCreateParam } from '../../components/useCreateParam'
import { useCreateTable, useTables } from '../../queries'

function CreateTableSheet({ branchId, existing, open, onOpenChange }: { branchId: string; existing: number[]; open: boolean; onOpenChange: (open: boolean) => void }) {
  const create = useCreateTable()
  const suggested = existing.length ? Math.max(...existing) + 1 : 1
  const schema = useMemo(() => z.object({
    tableNumber: z.number({ error: 'Enter a table number' }).int('Whole numbers only').min(1, 'Must be 1 or more')
      .refine((value) => !existing.includes(value), 'This table number already exists in the branch'),
  }), [existing])
  const form = useForm<{ tableNumber: number }>({ resolver: zodResolver(schema), values: { tableNumber: suggested } })
  const { errors } = form.formState

  const submit = form.handleSubmit(async ({ tableNumber }) => {
    try {
      await create.mutateAsync({ branchId, tableNumber })
      toast.success(`Table ${tableNumber} created with a QR code`)
      onOpenChange(false)
    } catch (error) {
      form.setError('root', { message: errorMessage(error) })
    }
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <form onSubmit={(event) => void submit(event)} className="flex h-full flex-col" noValidate>
          <SheetHeader>
            <DialogTitle>New table</DialogTitle>
            <DialogDescription>A unique QR code is generated for the table automatically.</DialogDescription>
          </SheetHeader>
          <SheetBody className="grid content-start gap-4">
            <Field label="Table number" htmlFor="table-number" required hint="Unique within the branch." error={errors.tableNumber?.message}>
              <Input id="table-number" type="number" min={1} autoFocus className="w-32" aria-invalid={Boolean(errors.tableNumber)} {...form.register('tableNumber', { valueAsNumber: true })} />
            </Field>
            {errors.root && <p className="rounded-md border border-danger/20 bg-danger-subtle px-3 py-2 text-sm text-danger" role="alert">{errors.root.message}</p>}
          </SheetBody>
          <SheetFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={create.isPending}>{create.isPending && <Loader2 className="animate-spin" />} Create table</Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Dialog>
  )
}

function PrintSheet({ tables, branchName }: { tables: RestaurantTable[]; branchName: string }) {
  const pages: RestaurantTable[][] = []
  for (let index = 0; index < tables.length; index += 6) pages.push(tables.slice(index, index + 6))
  return createPortal(
    <div className="print-area hidden print:block">
      {pages.map((page, pageIndex) => (
        <div key={pageIndex} className="grid h-[297mm] w-[210mm] grid-cols-2 grid-rows-3 gap-[8mm] p-[12mm]" style={{ breakAfter: 'page' }}>
          {page.map((table) => (
            <div key={table.id} className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-black p-4 text-black">
              <div className="text-sm font-semibold uppercase tracking-widest">{branchName}</div>
              <QrImage tableId={table.id} tableNumber={table.tableNumber} className="w-[48mm] border-0" />
              <div className="text-2xl font-bold">Table {table.tableNumber}</div>
              <div className="text-sm">Scan to order</div>
            </div>
          ))}
        </div>
      ))}
    </div>,
    document.body,
  )
}

function Tables({ branchId }: { branchId: string }) {
  const { branch } = useBranchScope()
  const { data = [], isLoading, isError, error, refetch } = useTables(branchId)
  const [params, setParams] = useSearchParams()
  const view = params.get('view') === 'list' ? 'list' : 'grid'
  const [open, setOpen] = useCreateParam()
  const [selected, setSelected] = useState<RestaurantTable | null>(null)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const download = useQrDownload()
  const sorted = useMemo(() => [...data].sort((a, b) => a.tableNumber - b.tableNumber), [data])
  const printable = sorted.filter((table) => picked.has(table.id))

  const toggle = (id: string) => setPicked((current) => {
    const next = new Set(current)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })
  const allPicked = sorted.length > 0 && picked.size === sorted.length

  const print = () => {
    if (!printable.length) return
    toast.message(`Preparing ${printable.length} QR card${printable.length === 1 ? '' : 's'}…`)
    window.setTimeout(() => window.print(), 600)
  }

  const columns = useMemo<DataTableColumn<RestaurantTable>[]>(() => [
    {
      id: 'select', enableSorting: false, enableHiding: false,
      header: () => <Checkbox checked={allPicked ? true : picked.size ? 'indeterminate' : false} onCheckedChange={() => setPicked(allPicked ? new Set() : new Set(sorted.map((t) => t.id)))} aria-label="Select all" />,
      cell: ({ row }) => <span onClick={(event) => event.stopPropagation()}><Checkbox checked={picked.has(row.original.id)} onCheckedChange={() => toggle(row.original.id)} aria-label={`Select table ${row.original.tableNumber}`} /></span>,
    },
    { id: 'qr', header: 'QR', enableSorting: false, cell: ({ row }) => <QrImage tableId={row.original.id} tableNumber={row.original.tableNumber} className="w-10" /> },
    { accessorKey: 'tableNumber', header: 'Table', cell: ({ row }) => <span className="font-semibold">Table {row.original.tableNumber}</span> },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge kind="table" value={row.original.status} /> },
    { id: 'qrUrl', header: 'Customer URL', accessorFn: (row) => row.qrUrl ?? '', cell: ({ row }) => row.original.qrUrl ? <span className="flex items-center gap-1" onClick={(event) => event.stopPropagation()}><code className="max-w-64 truncate font-mono text-xs text-muted-foreground">{row.original.qrUrl}</code><CopyButton value={row.original.qrUrl} label="Copy URL" /></span> : '—' },
    { id: 'createdAt', header: 'Created', accessorFn: (row) => row.createdAt ?? '', cell: ({ row }) => <span className="text-muted-foreground">{formatDateTime(row.original.createdAt)}</span> },
    {
      id: 'actions', header: '', enableSorting: false, enableHiding: false,
      cell: ({ row }) => <Tip content="Download PNG"><Button variant="ghost" size="icon-sm" onClick={(event) => { event.stopPropagation(); void download(row.original, branch?.code) }} aria-label="Download QR"><Download /></Button></Tip>,
    },
  ], [allPicked, branch?.code, download, picked, sorted])

  if (isError) return <div className="rounded-lg border bg-card"><ErrorState error={error} onRetry={() => void refetch()} /></div>

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Segmented
          value={view}
          onChange={(value) => setParams((current) => { const next = new URLSearchParams(current); if (value === 'list') next.set('view', 'list'); else next.delete('view'); return next }, { replace: true })}
          options={[{ value: 'grid', label: 'Grid', icon: <LayoutGrid /> }, { value: 'list', label: 'List', icon: <List /> }]}
        />
        {picked.size > 0 && <span className="text-sm text-muted-foreground">{picked.size} selected</span>}
        <div className="ml-auto flex gap-2">
          <Button variant="secondary" onClick={print} disabled={!printable.length}><Printer /> Print QR sheet{printable.length ? ` (${printable.length})` : ''}</Button>
          <Button onClick={() => setOpen(true)}><Plus /> New table</Button>
        </div>
      </div>

      {view === 'list' ? (
        <DataTable id="tables" data={sorted} columns={columns} loading={isLoading} rowId={(row) => row.id} onRowClick={setSelected} searchPlaceholder="Search tables…" empty={<EmptyState icon={QrCode} title="No tables yet" />} />
      ) : isLoading ? (
        <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-60" />)}</div>
      ) : sorted.length === 0 ? (
        <div className="rounded-lg border bg-card"><EmptyState icon={QrCode} title="No tables yet" description="Create a table to generate its QR code." action={<Button size="sm" onClick={() => setOpen(true)}><Plus /> New table</Button>} /></div>
      ) : (
        <>
          <label className="mb-3 flex w-fit items-center gap-2 text-sm text-muted-foreground">
            <Checkbox checked={allPicked ? true : picked.size ? 'indeterminate' : false} onCheckedChange={() => setPicked(allPicked ? new Set() : new Set(sorted.map((t) => t.id)))} />
            Select all for printing
          </label>
          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {sorted.map((table) => (
              <div key={table.id} className={cn('group relative overflow-hidden rounded-lg border bg-card shadow-xs transition-colors hover:border-foreground/20', picked.has(table.id) && 'border-primary ring-1 ring-primary')}>
                <div className="absolute left-2 top-2 z-10">
                  <Checkbox checked={picked.has(table.id)} onCheckedChange={() => toggle(table.id)} aria-label={`Select table ${table.tableNumber}`} className="bg-card" />
                </div>
                <button type="button" onClick={() => setSelected(table)} className="block w-full p-3 text-left focus-visible:outline-none">
                  <QrImage tableId={table.id} tableNumber={table.tableNumber} className="w-full" />
                  <div className="mt-3 flex items-center justify-between">
                    <span className="font-semibold">Table {table.tableNumber}</span>
                    <StatusBadge kind="table" value={table.status} />
                  </div>
                </button>
                <div className="flex border-t">
                  <Button variant="ghost" size="sm" className="flex-1 rounded-none" onClick={() => void download(table, branch?.code)}><Download /> PNG</Button>
                  {table.qrUrl && <div className="border-l"><CopyButton value={table.qrUrl} label="Copy customer URL" /></div>}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <CreateTableSheet branchId={branchId} existing={sorted.map((t) => t.tableNumber)} open={open} onOpenChange={setOpen} />
      <TableSheet table={selected} branchCode={branch?.code} onOpenChange={(value) => !value && setSelected(null)} />
      {printable.length > 0 && <PrintSheet tables={printable} branchName={branch?.name ?? ''} />}
    </>
  )
}

export function TablesPage() {
  return (
    <>
      <PageHeader title="Tables & QR codes" crumbs={[{ label: 'Restaurant setup' }, { label: 'Tables & QR' }]} description="Create tables, preview and download their QR codes, and print table cards in bulk." />
      <BranchRequired what="table management">{(branchId) => <Tables branchId={branchId} />}</BranchRequired>
    </>
  )
}
