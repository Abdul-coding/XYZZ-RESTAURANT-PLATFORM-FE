import { zodResolver } from '@hookform/resolvers/zod'
import { GripVertical, Loader2, Plus, Tags } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Skeleton, Switch } from '@/components/ui/controls'
import { Dialog, DialogDescription, DialogTitle, SheetBody, SheetContent, SheetFooter, SheetHeader } from '@/components/ui/dialog'
import { Field, Input } from '@/components/ui/input'
import { Tip } from '@/components/ui/menu'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState, ErrorState, errorMessage } from '@/components/domain/States'
import { BranchRequired } from '../../components/BranchRequired'
import { useCreateParam } from '../../components/useCreateParam'
import { useCreateCategory, useMenu } from '../../queries'

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a category name').max(80, 'Keep it under 80 characters'),
  displayOrder: z.number({ error: 'Enter a whole number' }).int('Enter a whole number').min(0, 'Must be 0 or more'),
})

type Values = z.infer<typeof schema>

function CreateCategorySheet({ branchId, open, onOpenChange, nextOrder }: { branchId: string; open: boolean; onOpenChange: (open: boolean) => void; nextOrder: number }) {
  const create = useCreateCategory()
  const form = useForm<Values>({ resolver: zodResolver(schema), values: { name: '', displayOrder: nextOrder } })

  const submit = form.handleSubmit(async (values) => {
    try {
      await create.mutateAsync({ branchId, ...values })
      toast.success(`Category “${values.name}” created`)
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
            <DialogTitle>New category</DialogTitle>
            <DialogDescription>Categories group items on the customer menu.</DialogDescription>
          </SheetHeader>
          <SheetBody className="grid content-start gap-4">
            <Field label="Name" htmlFor="category-name" required error={form.formState.errors.name?.message}>
              <Input id="category-name" autoFocus placeholder="e.g. Starters" aria-invalid={Boolean(form.formState.errors.name)} {...form.register('name')} />
            </Field>
            <Field label="Display order" htmlFor="category-order" hint="Lower numbers appear first." error={form.formState.errors.displayOrder?.message}>
              <Input id="category-order" type="number" min={0} className="w-32" {...form.register('displayOrder', { valueAsNumber: true })} />
            </Field>
            {form.formState.errors.root && <p className="rounded-md border border-danger/20 bg-danger-subtle px-3 py-2 text-sm text-danger" role="alert">{form.formState.errors.root.message}</p>}
          </SheetBody>
          <SheetFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={create.isPending}>{create.isPending && <Loader2 className="animate-spin" />} Create category</Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Dialog>
  )
}

function Categories({ branchId }: { branchId: string }) {
  const { data = [], isLoading, isError, error, refetch } = useMenu(branchId)
  const [open, setOpen] = useCreateParam()
  const sorted = [...data].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
  const nextOrder = sorted.length ? Math.max(...sorted.map((c) => c.displayOrder ?? 0)) + 1 : 1

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setOpen(true)}><Plus /> New category</Button>
      </div>
      <div className="overflow-hidden rounded-lg border bg-card shadow-xs">
        {isError ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : isLoading ? (
          <div className="grid gap-2 p-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-10" />)}</div>
        ) : sorted.length === 0 ? (
          <EmptyState icon={Tags} title="No categories yet" description="Create a category, then add menu items to it." action={<Button size="sm" onClick={() => setOpen(true)}><Plus /> New category</Button>} />
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-xs text-muted-foreground">
              <tr className="border-b">
                <th className="w-10 px-3 py-2" aria-label="Reorder" />
                <th className="px-3 py-2 text-left font-medium">Name</th>
                <th className="px-3 py-2 text-right font-medium">Order</th>
                <th className="px-3 py-2 text-right font-medium">Available items</th>
                <th className="px-3 py-2 text-left font-medium">Active</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((category) => (
                <tr key={category.id} className="border-b last:border-0 hover:bg-muted/40">
                  <td className="px-3 py-2.5 text-muted-foreground/40">
                    <Tip content="Reordering needs PATCH /admin/menu-categories/:id"><GripVertical className="size-4" /></Tip>
                  </td>
                  <td className="px-3 py-2.5 font-medium">{category.name}</td>
                  <td className="tabular px-3 py-2.5 text-right text-muted-foreground">{category.displayOrder ?? '—'}</td>
                  <td className="tabular px-3 py-2.5 text-right">{category.items.filter((item) => item.isAvailable !== false).length}</td>
                  <td className="px-3 py-2.5">
                    <Tip content="Waiting on PATCH /admin/menu-categories/:id"><span><Switch checked={category.isActive !== false} disabled aria-label={`${category.name} active`} /></span></Tip>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <CreateCategorySheet branchId={branchId} open={open} onOpenChange={setOpen} nextOrder={nextOrder} />
    </>
  )
}

export function CategoriesPage() {
  return (
    <>
      <PageHeader title="Categories" crumbs={[{ label: 'Menu' }, { label: 'Categories' }]} description="Group menu items and control the order they appear in." />
      <BranchRequired what="menu management">{(branchId) => <Categories branchId={branchId} />}</BranchRequired>
    </>
  )
}
