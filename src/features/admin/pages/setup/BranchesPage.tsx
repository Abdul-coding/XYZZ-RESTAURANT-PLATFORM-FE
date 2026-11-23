import { zodResolver } from '@hookform/resolvers/zod'
import { Building2, Loader2, Plus } from 'lucide-react'
import { useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import type { Branch } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogDescription, DialogTitle, SheetBody, SheetContent, SheetFooter, SheetHeader } from '@/components/ui/dialog'
import { Field, Input, Textarea } from '@/components/ui/input'
import { DataTable, type DataTableColumn } from '@/components/domain/DataTable'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState, ErrorState, errorMessage } from '@/components/domain/States'
import { Mono } from '@/components/domain/bits'
import { useScopedHref } from '@/components/shell/useScopedHref'
import { formatDateTime } from '@/lib/format'
import { useCreateParam } from '../../components/useCreateParam'
import { useBranches, useCreateBranch } from '../../queries'

const schema = z.object({
  code: z.string().trim().min(2, 'At least 2 characters').max(24, 'Keep it under 24 characters').regex(/^[A-Z0-9-]+$/, 'Use uppercase letters, numbers, and dashes'),
  name: z.string().trim().min(2, 'At least 2 characters'),
  address: z.string().trim(),
})

type Values = z.infer<typeof schema>

function CreateBranchSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const create = useCreateBranch()
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { code: '', name: '', address: '' } })
  const { errors } = form.formState

  const submit = form.handleSubmit(async (values) => {
    try {
      await create.mutateAsync({ code: values.code, name: values.name, address: values.address || undefined })
      toast.success(`Branch ${values.code} created`)
      form.reset()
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
            <DialogTitle>New branch</DialogTitle>
            <DialogDescription>Each branch has its own tables, menu, and staff.</DialogDescription>
          </SheetHeader>
          <SheetBody className="grid content-start gap-4">
            <Field label="Code" htmlFor="branch-code" required hint="Unique, uppercase. Shown on receipts and QR sheets." error={errors.code?.message}>
              <Input
                id="branch-code"
                autoFocus
                placeholder="e.g. BLR-INDIRANAGAR"
                className="font-mono uppercase"
                aria-invalid={Boolean(errors.code)}
                {...form.register('code', { setValueAs: (value: string) => value.toUpperCase() })}
              />
            </Field>
            <Field label="Name" htmlFor="branch-name" required error={errors.name?.message}>
              <Input id="branch-name" placeholder="e.g. XYZZ Indiranagar" aria-invalid={Boolean(errors.name)} {...form.register('name')} />
            </Field>
            <Field label="Address" htmlFor="branch-address" error={errors.address?.message}>
              <Textarea id="branch-address" rows={3} {...form.register('address')} />
            </Field>
            {errors.root && <p className="rounded-md border border-danger/20 bg-danger-subtle px-3 py-2 text-sm text-danger" role="alert">{errors.root.message}</p>}
          </SheetBody>
          <SheetFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={create.isPending}>{create.isPending && <Loader2 className="animate-spin" />} Create branch</Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Dialog>
  )
}

export function BranchesPage() {
  const { data = [], isLoading, isError, error, refetch } = useBranches()
  const [open, setOpen] = useCreateParam()
  const navigate = useNavigate()
  const scoped = useScopedHref()

  const columns = useMemo<DataTableColumn<Branch>[]>(() => [
    { accessorKey: 'code', header: 'Code', cell: ({ row }) => <Mono className="font-medium">{row.original.code}</Mono> },
    { accessorKey: 'name', header: 'Name', cell: ({ row }) => <span className="font-medium">{row.original.name}</span> },
    { accessorKey: 'address', header: 'Address', cell: ({ row }) => <span className="text-muted-foreground">{row.original.address ?? '—'}</span> },
    { accessorKey: 'isActive', header: 'Status', cell: ({ row }) => <Badge tone={row.original.isActive ? 'success' : 'neutral'} dot>{row.original.isActive ? 'Active' : 'Inactive'}</Badge> },
    { id: 'createdAt', header: 'Created', accessorFn: (row) => row.createdAt ?? '', cell: ({ row }) => <span className="text-muted-foreground">{formatDateTime(row.original.createdAt)}</span> },
  ], [])

  return (
    <>
      <PageHeader
        title="Branches"
        crumbs={[{ label: 'Restaurant setup' }, { label: 'Branches' }]}
        description="Every restaurant location. Only admins can manage branches."
        actions={<Button onClick={() => setOpen(true)}><Plus /> New branch</Button>}
      />
      {isError ? (
        <div className="rounded-lg border bg-card"><ErrorState error={error} onRetry={() => void refetch()} /></div>
      ) : (
        <DataTable
          id="branches"
          data={data}
          columns={columns}
          loading={isLoading}
          rowId={(row) => row.id}
          searchPlaceholder="Search code or name…"
          onRowClick={(row) => navigate(scoped(`/setup/branches/${row.id}`))}
          empty={<EmptyState icon={Building2} title="No branches" action={<Button size="sm" onClick={() => setOpen(true)}><Plus /> New branch</Button>} />}
        />
      )}
      <p className="mt-3 text-xs text-muted-foreground">Inactive branches appear once <code className="font-mono">GET /admin/branches</code> exists.</p>
      <CreateBranchSheet open={open} onOpenChange={setOpen} />
    </>
  )
}
