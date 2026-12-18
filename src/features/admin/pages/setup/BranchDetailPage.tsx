import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight, LayoutGrid, Loader2, Pencil, Tags, UtensilsCrossed } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import type { Branch } from '@/api/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/controls'
import { Dialog, DialogDescription, DialogTitle, SheetBody, SheetContent, SheetFooter, SheetHeader } from '@/components/ui/dialog'
import { Field, Input } from '@/components/ui/input'
import { KeyValueList, Mono } from '@/components/domain/bits'
import { KpiCard } from '@/components/domain/KpiCard'
import { PageHeader } from '@/components/domain/PageHeader'
import { ErrorState, errorMessage } from '@/components/domain/States'
import { StatusBadge } from '@/components/domain/StatusBadge'
import { formatDateTime } from '@/lib/format'
import { useBranch, useMenu, useStaffList, useTables, useUpdateBranch } from '../../queries'

const coordinate = (min: number, max: number, label: string) => z.string().trim().refine(
  (value) => value === '' || (Number.isFinite(Number(value)) && Number(value) >= min && Number(value) <= max),
  `${label} must be a number between ${min} and ${max}`,
)

const schema = z.object({
  name: z.string().trim().min(2, 'Enter at least 2 characters').max(120),
  address: z.string().max(300),
  latitude: coordinate(-90, 90, 'Latitude'),
  longitude: coordinate(-180, 180, 'Longitude'),
  isActive: z.boolean(),
})
type Values = z.infer<typeof schema>

function EditBranchSheet({ branch, open, onOpenChange }: { branch: Branch; open: boolean; onOpenChange: (open: boolean) => void }) {
  const update = useUpdateBranch()
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    values: {
      name: branch.name,
      address: branch.address ?? '',
      latitude: branch.latitude == null ? '' : String(branch.latitude),
      longitude: branch.longitude == null ? '' : String(branch.longitude),
      isActive: branch.isActive,
    },
  })

  const submit = form.handleSubmit(async (values) => {
    try {
      await update.mutateAsync({
        id: branch.id,
        name: values.name.trim(),
        address: values.address.trim() || null,
        latitude: values.latitude === '' ? null : Number(values.latitude),
        longitude: values.longitude === '' ? null : Number(values.longitude),
        isActive: values.isActive,
      })
      toast.success('Branch updated')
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
            <DialogTitle>Edit branch</DialogTitle>
            <DialogDescription>The branch code ({branch.code}) cannot be changed.</DialogDescription>
          </SheetHeader>
          <SheetBody className="grid content-start gap-4">
            <Field label="Name" htmlFor="branch-name" required error={form.formState.errors.name?.message}>
              <Input id="branch-name" autoFocus {...form.register('name')} />
            </Field>
            <Field label="Address" htmlFor="branch-address" error={form.formState.errors.address?.message}>
              <Input id="branch-address" {...form.register('address')} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Latitude" htmlFor="branch-lat" error={form.formState.errors.latitude?.message}>
                <Input id="branch-lat" inputMode="decimal" placeholder="12.9716" {...form.register('latitude')} />
              </Field>
              <Field label="Longitude" htmlFor="branch-lng" error={form.formState.errors.longitude?.message}>
                <Input id="branch-lng" inputMode="decimal" placeholder="77.5946" {...form.register('longitude')} />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4" {...form.register('isActive')} />
              Active (inactive branches are hidden from customers and the branch switcher)
            </label>
            {form.formState.errors.root && (
              <p className="rounded-md border border-danger/20 bg-danger-subtle px-3 py-2 text-sm text-danger" role="alert">{form.formState.errors.root.message}</p>
            )}
          </SheetBody>
          <SheetFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={update.isPending}>{update.isPending && <Loader2 className="animate-spin" />} Save changes</Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Dialog>
  )
}

export function BranchDetailPage() {
  const { branchId = '' } = useParams()
  const branch = useBranch(branchId)
  const tables = useTables(branchId)
  const menu = useMenu(branchId)
  const staff = useStaffList({ branchId, role: '', status: '' })
  const itemCount = (menu.data ?? []).reduce((sum, category) => sum + category.items.length, 0)
  const scopedTo = (path: string) => `${path}?branch=${branchId}`
  const [editing, setEditing] = useState(false)

  if (branch.isError) return <ErrorState error={branch.error} onRetry={() => void branch.refetch()} />

  return (
    <>
      <PageHeader
        title={branch.data?.name ?? 'Branch'}
        crumbs={[{ label: 'Restaurant setup' }, { label: 'Branches', to: '/setup/branches' }, { label: branch.data?.code ?? '…' }]}
        meta={branch.data && <Badge tone={branch.data.isActive ? 'success' : 'neutral'} dot>{branch.data.isActive ? 'Active' : 'Inactive'}</Badge>}
        actions={<Button variant="secondary" disabled={!branch.data} onClick={() => setEditing(true)}><Pencil /> Edit</Button>}
      />

      <Tabs defaultValue="overview">
        <TabsList className="mb-6">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="tables">Tables</TabsTrigger>
          <TabsTrigger value="staff">Staff</TabsTrigger>
          <TabsTrigger value="menu">Menu summary</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="grid gap-6">
          <section className="grid gap-4 sm:grid-cols-3">
            <KpiCard label="Tables" icon={LayoutGrid} loading={tables.isLoading} value={tables.data?.length ?? 0} to={scopedTo('/setup/tables')} />
            <KpiCard label="Categories" icon={Tags} loading={menu.isLoading} value={menu.data?.length ?? 0} to={scopedTo('/menu/categories')} />
            <KpiCard label="Menu items" icon={UtensilsCrossed} loading={menu.isLoading} value={itemCount} to={scopedTo('/menu/items')} />
          </section>
          <Card>
            <CardHeader><CardTitle>Details</CardTitle></CardHeader>
            <CardContent>
              {branch.isLoading ? <Skeleton className="h-24" /> : branch.data && (
                <KeyValueList items={[
                  { label: 'Code', value: <Mono>{branch.data.code}</Mono> },
                  { label: 'Name', value: branch.data.name },
                  { label: 'Address', value: branch.data.address ?? '—' },
                  { label: 'Map pin', value: branch.data.latitude != null && branch.data.longitude != null ? <Mono>{`${branch.data.latitude}, ${branch.data.longitude}`}</Mono> : '—' },
                  { label: 'Created', value: formatDateTime(branch.data.createdAt) },
                  { label: 'Branch ID', value: <Mono>{branch.data.id}</Mono> },
                ]} />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="tables">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Tables</CardTitle>
              <Button asChild variant="ghost" size="sm"><Link to={scopedTo('/setup/tables')}>Manage tables <ArrowRight /></Link></Button>
            </CardHeader>
            <CardContent>
              {tables.isLoading ? <Skeleton className="h-24" /> : (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-10">
                  {[...(tables.data ?? [])].sort((a, b) => a.tableNumber - b.tableNumber).map((table) => (
                    <div key={table.id} className="grid gap-1 rounded-md border p-2 text-center">
                      <span className="text-lg font-semibold">{table.tableNumber}</span>
                      <StatusBadge kind="table" value={table.status} className="justify-center" />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="staff">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Staff</CardTitle>
              <Button asChild variant="ghost" size="sm"><Link to={scopedTo('/staff')}>Manage staff <ArrowRight /></Link></Button>
            </CardHeader>
            <CardContent>
              {staff.isError ? <ErrorState error={staff.error} onRetry={() => void staff.refetch()} /> : staff.isLoading ? <Skeleton className="h-24" /> : !staff.data?.length ? (
                <p className="text-sm text-muted-foreground">No staff assigned to this branch yet.</p>
              ) : (
                <ul className="divide-y">
                  {staff.data.map((member) => (
                    <li key={member.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <Link to={scopedTo(`/staff/${member.id}`)} className="font-medium hover:underline">
                        {[member.firstName, member.lastName].filter(Boolean).join(' ')}
                      </Link>
                      <span className="truncate text-muted-foreground">{member.email ?? '—'}</span>
                      <span className="flex items-center gap-2">
                        <Badge tone="neutral">{member.role}</Badge>
                        <Badge tone={member.isActive ? 'success' : 'neutral'} dot>{member.isActive ? 'Active' : 'Inactive'}</Badge>
                      </span>
                      <span className="hidden text-muted-foreground sm:inline">{member.lastLoginAt ? formatDateTime(member.lastLoginAt) : 'Never signed in'}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="menu">
          <Card>
            <CardHeader><CardTitle>Menu summary</CardTitle></CardHeader>
            <CardContent>
              {menu.isLoading ? <Skeleton className="h-24" /> : (
                <ul className="divide-y">
                  {(menu.data ?? []).map((category) => (
                    <li key={category.id} className="flex items-center justify-between py-2 text-sm">
                      <span className="font-medium">{category.name}</span>
                      <span className="tabular text-muted-foreground">{category.items.length} items</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings">
          <Card>
            <CardHeader><CardTitle>Settings</CardTitle></CardHeader>
            <CardContent className="grid gap-3 text-sm">
              <p className="text-muted-foreground">Change the branch name, address, map pin, or active state.</p>
              <div><Button variant="secondary" disabled={!branch.data} onClick={() => setEditing(true)}><Pencil /> Edit branch</Button></div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      {branch.data && <EditBranchSheet branch={branch.data} open={editing} onOpenChange={setEditing} />}
    </>
  )
}
