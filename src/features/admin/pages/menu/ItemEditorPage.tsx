import { zodResolver } from '@hookform/resolvers/zod'
import { ImageOff, Loader2, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Controller, useFieldArray, useForm, useWatch, type Control, type UseFormRegister, type FieldErrors } from 'react-hook-form'
import { useBlocker, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { formatMoney } from '@/api/money'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox, Skeleton } from '@/components/ui/controls'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, Input, Select, Textarea } from '@/components/ui/input'
import { Tip } from '@/components/ui/menu'
import { PageHeader } from '@/components/domain/PageHeader'
import { ErrorState, errorMessage } from '@/components/domain/States'
import { useScopedHref } from '@/components/shell/useScopedHref'
import { BranchRequired } from '../../components/BranchRequired'
import { useCreateMenuItem, useMenu, useMenuItem, useUpdateMenuItem } from '../../queries'
import { emptyItem, itemSchema, toFormValues, type ItemValues } from './itemSchema'
import { DeleteMenuItemDialog } from './DeleteMenuItemDialog'

function SectionCard({ title, description, children, action }: { title: string; description?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between">
        <div>
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription className="mt-0.5">{description}</CardDescription>}
        </div>
        {action}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

function AddonGroupFields({ index, control, register, errors, onRemove, readOnly }: {
  index: number
  control: Control<ItemValues>
  register: UseFormRegister<ItemValues>
  errors: FieldErrors<ItemValues>
  onRemove: () => void
  readOnly: boolean
}) {
  const addons = useFieldArray({ control, name: `addonGroups.${index}.addons` })
  const groupErrors = errors.addonGroups?.[index]

  return (
    <div className="rounded-md border">
      <div className="grid gap-3 border-b bg-muted/30 p-3 sm:grid-cols-[1fr_auto_88px_88px_auto] sm:items-start">
        <Field label="Group name" error={groupErrors?.name?.message}>
          <Input placeholder="e.g. Extras" aria-invalid={Boolean(groupErrors?.name)} {...register(`addonGroups.${index}.name`)} />
        </Field>
        <label className="flex h-9 items-center gap-2 self-end text-sm">
          <Controller
            control={control}
            name={`addonGroups.${index}.isRequired`}
            render={({ field }) => (
              <Checkbox checked={field.value} disabled={readOnly} onCheckedChange={(checked) => field.onChange(checked === true)} onBlur={field.onBlur} />
            )}
          />
          Required
        </label>
        <Field label="Min" error={groupErrors?.minSelection?.message}>
          <Input type="number" min={0} aria-invalid={Boolean(groupErrors?.minSelection)} {...register(`addonGroups.${index}.minSelection`, { valueAsNumber: true })} />
        </Field>
        <Field label="Max" error={groupErrors?.maxSelection?.message}>
          <Input type="number" min={1} aria-invalid={Boolean(groupErrors?.maxSelection)} {...register(`addonGroups.${index}.maxSelection`, { valueAsNumber: true })} />
        </Field>
        {!readOnly && (
          <Tip content="Remove group">
            <Button type="button" variant="ghost" size="icon" className="self-end text-muted-foreground" onClick={onRemove} aria-label="Remove group"><Trash2 /></Button>
          </Tip>
        )}
      </div>
      <div className="grid gap-2 p-3">
        {addons.fields.map((field, addonIndex) => {
          const addonErrors = groupErrors?.addons?.[addonIndex]
          return (
            <div key={field.id} className="grid grid-cols-[1fr_120px_auto] items-start gap-2">
              <div>
                <Input placeholder="Add-on name" aria-label="Add-on name" aria-invalid={Boolean(addonErrors?.name)} {...register(`addonGroups.${index}.addons.${addonIndex}.name`)} />
                {addonErrors?.name && <p className="mt-1 text-xs text-danger">{addonErrors.name.message}</p>}
              </div>
              <div>
                <Input type="number" min={0} step="0.01" placeholder="Price" aria-label="Add-on price" aria-invalid={Boolean(addonErrors?.price)} {...register(`addonGroups.${index}.addons.${addonIndex}.price`, { valueAsNumber: true })} />
                {addonErrors?.price && <p className="mt-1 text-xs text-danger">{addonErrors.price.message}</p>}
              </div>
              {!readOnly && <Button type="button" variant="ghost" size="icon" className="text-muted-foreground" onClick={() => addons.remove(addonIndex)} aria-label="Remove add-on"><Trash2 /></Button>}
            </div>
          )
        })}
        {groupErrors?.addons?.root?.message && <p className="text-xs text-danger">{groupErrors.addons.root.message}</p>}
        {groupErrors?.addons?.message && <p className="text-xs text-danger">{groupErrors.addons.message}</p>}
        {!readOnly && (
          <Button type="button" variant="ghost" size="sm" className="w-fit" onClick={() => addons.append({ name: '', price: 0 })}><Plus /> Add add-on</Button>
        )}
      </div>
    </div>
  )
}

function Preview({ control, categoryName }: { control: Control<ItemValues>; categoryName?: string }) {
  const values = useWatch({ control })
  const prices = [values.basePrice, ...(values.variants ?? []).map((variant) => variant?.price)].filter((value): value is number => typeof value === 'number' && !Number.isNaN(value))
  const from = prices.length ? Math.min(...prices) : 0
  return (
    <Card className="sticky top-20 self-start">
      <CardHeader>
        <CardTitle>Customer preview</CardTitle>
        <CardDescription>How the item appears on the menu.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-hidden rounded-lg border bg-background">
          {values.imageUrl ? (
            <img src={values.imageUrl} alt="" className="aspect-[4/3] w-full object-cover" onError={(event) => { event.currentTarget.style.display = 'none' }} />
          ) : (
            <div className="flex aspect-[4/3] items-center justify-center bg-muted text-muted-foreground"><ImageOff className="size-6" /></div>
          )}
          <div className="grid gap-1.5 p-3">
            {categoryName && <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{categoryName}</span>}
            <div className="flex items-start justify-between gap-2">
              <span className="font-semibold">{values.name || 'Item name'}</span>
              <span className="tabular whitespace-nowrap text-sm font-medium">{(values.variants?.length ?? 0) > 0 ? 'from ' : ''}{formatMoney(from)}</span>
            </div>
            {values.description && <p className="line-clamp-3 text-xs text-muted-foreground">{values.description}</p>}
            {(values.variants?.length ?? 0) > 0 && (
              <div className="flex flex-wrap gap-1 pt-1">
                {values.variants!.map((variant, index) => variant?.name ? <span key={index} className="rounded border px-1.5 py-0.5 text-[11px]">{variant.name}</span> : null)}
              </div>
            )}
            {(values.addonGroups?.length ?? 0) > 0 && (
              <p className="pt-1 text-[11px] text-muted-foreground">Customisable · {values.addonGroups!.length} option group{values.addonGroups!.length === 1 ? '' : 's'}</p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function Editor({ branchId, itemId }: { branchId: string; itemId?: string }) {
  const readOnly = false
  const navigate = useNavigate()
  const scoped = useScopedHref()
  const menu = useMenu(branchId)
  const existing = useMenuItem(itemId)
  const create = useCreateMenuItem()
  const update = useUpdateMenuItem(branchId)
  const categories = menu.data ?? []
  const [confirmDelete, setConfirmDelete] = useState(false)
  const deleted = useRef(false)

  const form = useForm<ItemValues>({ resolver: zodResolver(itemSchema), defaultValues: emptyItem, mode: 'onBlur' })
  const { register, control, handleSubmit, formState, reset } = form
  const errors = formState.errors
  const variants = useFieldArray({ control, name: 'variants' })
  const groups = useFieldArray({ control, name: 'addonGroups' })
  const categoryId = useWatch({ control, name: 'categoryId' })

  useEffect(() => {
    if (!existing.data) return
    const values = toFormValues(existing.data)
    if (!values.categoryId) values.categoryId = categories.find((c) => c.items.some((item) => item.id === existing.data!.id))?.id ?? ''
    reset(values)
  }, [existing.data, categories, reset])

  useEffect(() => {
    if (!readOnly && !categoryId && categories[0]) form.setValue('categoryId', categories[0].id)
  }, [categories, categoryId, form, readOnly])

  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    !readOnly && !deleted.current && formState.isDirty && !formState.isSubmitSuccessful && currentLocation.pathname !== nextLocation.pathname,
  )

  useEffect(() => {
    if (readOnly || !formState.isDirty) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [formState.isDirty, readOnly])

  const submit = handleSubmit(async (values) => {
    const body = {
      categoryId: values.categoryId,
      name: values.name,
      description: values.description || undefined,
      imageUrl: values.imageUrl || undefined,
      basePrice: values.basePrice,
      variants: values.variants.length ? values.variants : undefined,
      addonGroups: values.addonGroups.length ? values.addonGroups : undefined,
    }
    try {
      if (itemId) {
        const item = await update.mutateAsync({ id: itemId, body })
        toast.success(`“${item.name}” saved`)
        reset(toFormValues(item))
        return
      }
      const item = await create.mutateAsync({ branchId, ...body })
      toast.success(`“${item.name}” added to the menu`)
      navigate(scoped(`/menu/items/${item.id}`), { replace: true })
    } catch (error) {
      form.setError('root', { message: errorMessage(error) })
      toast.error(errorMessage(error))
    }
  }, () => toast.error('Fix the highlighted fields before saving'))

  if (existing.isError) return <div className="rounded-lg border bg-card"><ErrorState error={existing.error} onRetry={() => void existing.refetch()} /></div>
  if (itemId && existing.isLoading) return <div className="grid gap-4 lg:grid-cols-[1fr_320px]"><Skeleton className="h-96" /><Skeleton className="h-80" /></div>

  return (
    <form onSubmit={(event) => void submit(event)} noValidate>
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <fieldset disabled={readOnly} className="grid min-w-0 gap-6">
          <SectionCard title="Basics" description="What customers see first.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" htmlFor="item-name" required error={errors.name?.message} className="sm:col-span-2">
                <Input id="item-name" placeholder="e.g. Masala Dosa" aria-invalid={Boolean(errors.name)} {...register('name')} />
              </Field>
              <Field label="Description" htmlFor="item-description" error={errors.description?.message} className="sm:col-span-2">
                <Textarea id="item-description" rows={3} placeholder="Short, appetising description" {...register('description')} />
              </Field>
              <Field label="Category" htmlFor="item-category" required error={errors.categoryId?.message}>
                <Select id="item-category" aria-invalid={Boolean(errors.categoryId)} {...register('categoryId')}>
                  <option value="" disabled>Choose a category</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </Field>
              <Field label="Base price (₹)" htmlFor="item-price" required error={errors.basePrice?.message}>
                <Input id="item-price" type="number" min={0} step="0.01" aria-invalid={Boolean(errors.basePrice)} {...register('basePrice', { valueAsNumber: true })} />
              </Field>
              <Field label="Image URL" htmlFor="item-image" hint="Paste a link to the dish photo." error={errors.imageUrl?.message} className="sm:col-span-2">
                <Input id="item-image" placeholder="https://…" aria-invalid={Boolean(errors.imageUrl)} {...register('imageUrl')} />
              </Field>
            </div>
          </SectionCard>

          <SectionCard
            title="Variants"
            description="Sizes or portions with their own price, e.g. Regular and Large."
            action={!readOnly && <Button type="button" variant="secondary" size="sm" onClick={() => variants.append({ name: '', price: 0 })}><Plus /> Add variant</Button>}
          >
            {variants.fields.length === 0 ? (
              <p className="text-sm text-muted-foreground">No variants. Customers order the item at its base price.</p>
            ) : (
              <div className="grid gap-2">
                <div className="grid grid-cols-[1fr_140px_40px] gap-2 text-xs font-medium text-muted-foreground"><span>Name</span><span>Price (₹)</span><span /></div>
                {variants.fields.map((field, index) => (
                  <div key={field.id} className="grid grid-cols-[1fr_140px_40px] items-start gap-2">
                    <div>
                      <Input placeholder="e.g. Large" aria-label="Variant name" aria-invalid={Boolean(errors.variants?.[index]?.name)} {...register(`variants.${index}.name`)} />
                      {errors.variants?.[index]?.name && <p className="mt-1 text-xs text-danger">{errors.variants[index]?.name?.message}</p>}
                    </div>
                    <div>
                      <Input type="number" min={0} step="0.01" aria-label="Variant price" aria-invalid={Boolean(errors.variants?.[index]?.price)} {...register(`variants.${index}.price`, { valueAsNumber: true })} />
                      {errors.variants?.[index]?.price && <p className="mt-1 text-xs text-danger">{errors.variants[index]?.price?.message}</p>}
                    </div>
                    {!readOnly && <Button type="button" variant="ghost" size="icon" className="text-muted-foreground" onClick={() => variants.remove(index)} aria-label="Remove variant"><Trash2 /></Button>}
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard
            title="Add-on groups"
            description="Optional or required extras. Min ≤ max, max ≤ number of add-ons, and required groups need a min of 1."
            action={!readOnly && <Button type="button" variant="secondary" size="sm" onClick={() => groups.append({ name: '', isRequired: false, minSelection: 0, maxSelection: 1, addons: [{ name: '', price: 0 }] })}><Plus /> Add group</Button>}
          >
            {groups.fields.length === 0 ? (
              <p className="text-sm text-muted-foreground">No add-ons.</p>
            ) : (
              <div className="grid gap-3">
                {groups.fields.map((field, index) => (
                  <AddonGroupFields key={field.id} index={index} control={control} register={register} errors={errors} onRemove={() => groups.remove(index)} readOnly={readOnly} />
                ))}
              </div>
            )}
          </SectionCard>
          {errors.root && <p className="rounded-md border border-danger/20 bg-danger-subtle px-3 py-2 text-sm text-danger" role="alert">{errors.root.message}</p>}
        </fieldset>

        <Preview control={control} categoryName={categories.find((c) => c.id === categoryId)?.name} />
      </div>

      <div className="sticky bottom-0 z-20 -mx-4 -mb-6 mt-6 border-t bg-background/90 backdrop-blur md:-mx-8">
        <div className="flex items-center justify-end gap-2 px-4 py-3 md:px-8">
          {itemId && !readOnly && (
            <Button type="button" variant="ghost" className="mr-auto text-danger hover:bg-danger-subtle" onClick={() => setConfirmDelete(true)}><Trash2 /> Delete item</Button>
          )}
          {!readOnly && formState.isDirty && <span className={itemId ? 'text-sm text-muted-foreground' : 'mr-auto text-sm text-muted-foreground'}>Unsaved changes</span>}
          <Button type="button" variant="secondary" onClick={() => navigate(scoped('/menu/items'))}>Cancel</Button>
          <Button type="submit" disabled={create.isPending || update.isPending}>
            {(create.isPending || update.isPending) && <Loader2 className="animate-spin" />}
            {itemId ? 'Save changes' : 'Create item'}
          </Button>
        </div>
      </div>

      <DeleteMenuItemDialog
        branchId={branchId}
        item={confirmDelete && existing.data ? { id: existing.data.id, name: existing.data.name } : null}
        onOpenChange={setConfirmDelete}
        onDeleted={() => { deleted.current = true; navigate(scoped('/menu/items'), { replace: true }) }}
      />

      <Dialog open={blocker.state === 'blocked'} onOpenChange={(open) => !open && blocker.reset?.()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Discard unsaved changes?</DialogTitle>
            <DialogDescription>You have changes to this item that haven't been saved. Leaving now will lose them.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => blocker.reset?.()}>Keep editing</Button>
            <Button variant="destructive" onClick={() => blocker.proceed?.()}>Discard and leave</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  )
}

export function ItemEditorPage() {
  const { itemId } = useParams()
  const existing = useMenuItem(itemId)
  const title = itemId ? existing.data?.name ?? 'Menu item' : 'New menu item'
  return (
    <>
      <PageHeader
        title={title}
        crumbs={[{ label: 'Menu' }, { label: 'Menu items', to: '/menu/items' }, { label: itemId ? 'Item' : 'New' }]}
        description={itemId ? undefined : 'Add an item with optional variants and add-on groups.'}
      />
      <BranchRequired what="menu management">{(branchId) => <Editor branchId={branchId} itemId={itemId} />}</BranchRequired>
    </>
  )
}
