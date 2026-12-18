import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, Plus, Tags } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import type { OfferRecord } from '@/api/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogDescription, DialogTitle, SheetBody, SheetContent, SheetFooter, SheetHeader } from '@/components/ui/dialog'
import { Field, Input, Select, Textarea } from '@/components/ui/input'
import { DataTable, type DataTableColumn } from '@/components/domain/DataTable'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState, ErrorState, errorMessage } from '@/components/domain/States'
import { formatDateTime } from '@/lib/format'
import { useBranchScope } from '@/lib/branch'
import { useCreateParam } from '../../components/useCreateParam'
import { useCreateOffer, useOffers } from '../../queries'

const schema = z.object({
  branchId: z.string().min(1, 'Choose a branch'),
  title: z.string().trim().min(1, 'Enter a title').max(120),
  description: z.string().max(500).optional(),
  discountPercentage: z.number({ error: 'Enter a discount' }).min(0.01, 'Discount must be above 0').max(100),
  validFrom: z.string().min(1, 'Choose a start'),
  validTo: z.string().min(1, 'Choose an end'),
})

type Values = z.infer<typeof schema>

const columns: DataTableColumn<OfferRecord>[] = [
  { accessorKey: 'title', header: 'Title' },
  {
    accessorKey: 'discountPercentage',
    header: 'Discount',
    cell: ({ row }) => <span className="tabular">{Number(row.original.discountPercentage)}%</span>,
    meta: { align: 'right' },
  },
  {
    id: 'branch',
    header: 'Branch',
    accessorFn: (row) => row.branch.name,
  },
  {
    accessorKey: 'validFrom',
    header: 'Starts',
    cell: ({ row }) => formatDateTime(row.original.validFrom),
  },
  {
    accessorKey: 'validTo',
    header: 'Ends',
    cell: ({ row }) => formatDateTime(row.original.validTo),
  },
  {
    id: 'status',
    header: 'Status',
    accessorFn: (row) => row.isActive ? 'Active' : 'Inactive',
    cell: ({ row }) => (
      <Badge tone={row.original.isActive ? 'success' : 'neutral'} dot>
        {row.original.isActive ? 'Active' : 'Inactive'}
      </Badge>
    ),
  },
]

function CreateOfferSheet({
  open,
  onOpenChange,
  branches,
  defaultBranchId,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  branches: { id: string; name: string }[]
  defaultBranchId: string
}) {
  const create = useCreateOffer()
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    values: {
      branchId: defaultBranchId,
      title: '',
      description: '',
      discountPercentage: 10,
      validFrom: '',
      validTo: '',
    },
  })

  const submit = form.handleSubmit(async (values) => {
    try {
      await create.mutateAsync({
        branchId: values.branchId,
        title: values.title,
        description: values.description?.trim() || undefined,
        discountPercentage: values.discountPercentage,
        validFrom: new Date(values.validFrom).toISOString(),
        validTo: new Date(values.validTo).toISOString(),
      })
      toast.success(`Offer “${values.title}” created`)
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
            <DialogTitle>New offer</DialogTitle>
            <DialogDescription>Time-boxed discounts scheduled for a branch.</DialogDescription>
          </SheetHeader>
          <SheetBody className="grid content-start gap-4">
            <Field label="Branch" htmlFor="offer-branch" required error={form.formState.errors.branchId?.message}>
              <Select id="offer-branch" {...form.register('branchId')}>
                <option value="">Select branch</option>
                {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
              </Select>
            </Field>
            <Field label="Title" htmlFor="offer-title" required error={form.formState.errors.title?.message}>
              <Input id="offer-title" autoFocus {...form.register('title')} />
            </Field>
            <Field label="Description" htmlFor="offer-desc">
              <Textarea id="offer-desc" rows={3} {...form.register('description')} />
            </Field>
            <Field label="Discount %" htmlFor="offer-pct" required error={form.formState.errors.discountPercentage?.message}>
              <Input id="offer-pct" type="number" min={0.01} max={100} step="0.01" className="w-32" {...form.register('discountPercentage', { valueAsNumber: true })} />
            </Field>
            <Field label="Starts" htmlFor="offer-from" required error={form.formState.errors.validFrom?.message}>
              <Input id="offer-from" type="datetime-local" {...form.register('validFrom')} />
            </Field>
            <Field label="Ends" htmlFor="offer-to" required error={form.formState.errors.validTo?.message}>
              <Input id="offer-to" type="datetime-local" {...form.register('validTo')} />
            </Field>
            {form.formState.errors.root && (
              <p className="rounded-md border border-danger/20 bg-danger-subtle px-3 py-2 text-sm text-danger" role="alert">{form.formState.errors.root.message}</p>
            )}
          </SheetBody>
          <SheetFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={create.isPending}>{create.isPending && <Loader2 className="animate-spin" />} Create offer</Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Dialog>
  )
}

export function OffersPage() {
  const { branchId, branches, isAll } = useBranchScope()
  const offers = useOffers(isAll ? null : branchId)
  const [open, setOpen] = useCreateParam()
  const defaultBranchId = branchId ?? branches[0]?.id ?? ''

  return (
    <>
      <PageHeader
        title="Offers"
        crumbs={[{ label: 'Menu' }, { label: 'Offers' }]}
        description="Time-boxed discounts, scheduled in the branch time zone."
        actions={<Button onClick={() => setOpen(true)} disabled={!defaultBranchId}><Plus /> New offer</Button>}
      />
      {offers.isError ? (
        <div className="rounded-lg border bg-card"><ErrorState error={offers.error} onRetry={() => void offers.refetch()} /></div>
      ) : (
        <DataTable
          id="offers"
          data={offers.data ?? []}
          columns={columns}
          loading={offers.isLoading}
          rowId={(row) => row.id}
          searchPlaceholder="Search offers…"
          exportName="offers"
          empty={<EmptyState icon={Tags} title="No offers" description="Create a time-boxed discount for a branch." />}
        />
      )}
      <CreateOfferSheet
        open={open}
        onOpenChange={setOpen}
        branches={branches.map((branch) => ({ id: branch.id, name: branch.name }))}
        defaultBranchId={defaultBranchId}
      />
    </>
  )
}
