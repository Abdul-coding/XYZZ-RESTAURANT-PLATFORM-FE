import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, Percent, Plus } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import type { TaxConfiguration } from '@/api/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogDescription, DialogTitle, SheetBody, SheetContent, SheetFooter, SheetHeader } from '@/components/ui/dialog'
import { Field, Input, Select } from '@/components/ui/input'
import { DataTable, type DataTableColumn } from '@/components/domain/DataTable'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState, ErrorState, errorMessage } from '@/components/domain/States'
import { formatDateTime } from '@/lib/format'
import { useAuth } from '@/lib/auth/auth'
import { can } from '@/lib/auth/permissions'
import { useBranchScope } from '@/lib/branch'
import { useCreateParam } from '../../components/useCreateParam'
import { useCreateTaxConfiguration, useTaxConfigurations } from '../../queries'

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(80),
  percentage: z.number({ error: 'Enter a percentage' }).min(0).max(100),
  branchId: z.string().optional(),
  validFrom: z.string().optional(),
  validUntil: z.string().optional(),
})

type Values = z.infer<typeof schema>

const columns: DataTableColumn<TaxConfiguration>[] = [
  { accessorKey: 'name', header: 'Name' },
  {
    accessorKey: 'percentage',
    header: 'Percentage',
    cell: ({ row }) => <span className="tabular">{Number(row.original.percentage)}%</span>,
    meta: { align: 'right' },
  },
  {
    id: 'branch',
    header: 'Branch',
    accessorFn: (row) => row.branch?.name ?? 'All branches',
    cell: ({ row }) => row.original.branch?.name ?? <span className="text-muted-foreground">All branches</span>,
  },
  {
    accessorKey: 'validFrom',
    header: 'Valid from',
    cell: ({ row }) => formatDateTime(row.original.validFrom),
  },
  {
    id: 'validUntil',
    header: 'Valid until',
    accessorFn: (row) => row.validUntil ?? '',
    cell: ({ row }) => row.original.validUntil ? formatDateTime(row.original.validUntil) : <span className="text-muted-foreground">Open</span>,
  },
  {
    id: 'active',
    header: 'Active',
    accessorFn: (row) => row.isActive ? 'Active' : 'Inactive',
    cell: ({ row }) => (
      <Badge tone={row.original.isActive ? 'success' : 'neutral'} dot>
        {row.original.isActive ? 'Active' : 'Inactive'}
      </Badge>
    ),
  },
]

function CreateTaxSheet({
  open,
  onOpenChange,
  branches,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  branches: { id: string; name: string }[]
}) {
  const create = useCreateTaxConfiguration()
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: 'GST', percentage: 5, branchId: '', validFrom: '', validUntil: '' },
  })

  const submit = form.handleSubmit(async (values) => {
    try {
      await create.mutateAsync({
        name: values.name,
        percentage: values.percentage,
        branchId: values.branchId || undefined,
        validFrom: values.validFrom ? new Date(values.validFrom).toISOString() : undefined,
        validUntil: values.validUntil ? new Date(values.validUntil).toISOString() : undefined,
      })
      toast.success(`Tax “${values.name}” created`)
      form.reset({ name: 'GST', percentage: 5, branchId: '', validFrom: '', validUntil: '' })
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
            <DialogTitle>New tax</DialogTitle>
            <DialogDescription>Applied at checkout. Overlapping active periods for one branch are blocked.</DialogDescription>
          </SheetHeader>
          <SheetBody className="grid content-start gap-4">
            <Field label="Name" htmlFor="tax-name" required error={form.formState.errors.name?.message}>
              <Input id="tax-name" autoFocus {...form.register('name')} />
            </Field>
            <Field label="Percentage" htmlFor="tax-pct" required error={form.formState.errors.percentage?.message}>
              <Input id="tax-pct" type="number" min={0} max={100} step="0.01" className="w-32" {...form.register('percentage', { valueAsNumber: true })} />
            </Field>
            <Field label="Branch" htmlFor="tax-branch" hint="Leave blank for all branches.">
              <Select id="tax-branch" {...form.register('branchId')}>
                <option value="">All branches</option>
                {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
              </Select>
            </Field>
            <Field label="Valid from" htmlFor="tax-from">
              <Input id="tax-from" type="datetime-local" {...form.register('validFrom')} />
            </Field>
            <Field label="Valid until" htmlFor="tax-until" hint="Optional end date.">
              <Input id="tax-until" type="datetime-local" {...form.register('validUntil')} />
            </Field>
            {form.formState.errors.root && (
              <p className="rounded-md border border-danger/20 bg-danger-subtle px-3 py-2 text-sm text-danger" role="alert">{form.formState.errors.root.message}</p>
            )}
          </SheetBody>
          <SheetFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={create.isPending}>{create.isPending && <Loader2 className="animate-spin" />} Create tax</Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Dialog>
  )
}

export function TaxesPage() {
  const { staff } = useAuth()
  const canEdit = can(staff?.user.role, 'menu.taxes.edit')
  const { branchId, branches, isAll } = useBranchScope()
  const taxes = useTaxConfigurations(isAll ? null : branchId)
  const [open, setOpen] = useCreateParam()

  return (
    <>
      <PageHeader
        title="Taxes"
        crumbs={[{ label: 'Menu' }, { label: 'Taxes' }]}
        description="Tax configurations applied at checkout. Overlapping active periods for one branch are blocked."
        actions={canEdit ? <Button onClick={() => setOpen(true)}><Plus /> New tax</Button> : undefined}
      />
      {taxes.isError ? (
        <div className="rounded-lg border bg-card"><ErrorState error={taxes.error} onRetry={() => void taxes.refetch()} /></div>
      ) : (
        <DataTable
          id="taxes"
          data={taxes.data ?? []}
          columns={columns}
          loading={taxes.isLoading}
          rowId={(row) => row.id}
          searchPlaceholder="Search taxes…"
          exportName="taxes"
          empty={<EmptyState icon={Percent} title="No tax configurations" description="Create a tax to apply GST or other rates at checkout." />}
        />
      )}
      {canEdit && (
        <CreateTaxSheet
          open={open}
          onOpenChange={setOpen}
          branches={branches.map((branch) => ({ id: branch.id, name: branch.name }))}
        />
      )}
    </>
  )
}
