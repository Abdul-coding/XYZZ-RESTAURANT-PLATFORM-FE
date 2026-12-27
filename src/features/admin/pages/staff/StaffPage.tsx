import { zodResolver } from '@hookform/resolvers/zod'
import { CheckCircle2, Eye, EyeOff, KeyRound, Loader2, RefreshCw, UserPlus, UserX, UsersRound } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useScopedHref } from '@/components/shell/useScopedHref'
import { toast } from 'sonner'
import { z } from 'zod'
import type { StaffMember, StaffRole } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, SheetBody, SheetContent, SheetFooter, SheetHeader } from '@/components/ui/dialog'
import { Field, Input, Select } from '@/components/ui/input'
import { Tip } from '@/components/ui/menu'
import { CopyButton, KeyValueList } from '@/components/domain/bits'
import { DataTable, type DataTableColumn } from '@/components/domain/DataTable'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState, ErrorState, errorMessage } from '@/components/domain/States'
import { StatusBadge, humanize } from '@/components/domain/StatusBadge'
import { formatDateTime } from '@/lib/format'
import { useAuth } from '@/lib/auth/auth'
import { creatableRoles } from '@/lib/auth/permissions'
import { useBranchScope } from '@/lib/branch'
import { useCreateParam } from '../../components/useCreateParam'
import { useCreateStaff, useIssueTemporaryPassword, useSetStaffActive, useStaffList } from '../../queries'

function generatePassword() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
  const symbols = '!@#$%&*'
  const bytes = crypto.getRandomValues(new Uint32Array(14))
  const body = Array.from(bytes.slice(0, 12), (value) => alphabet[value % alphabet.length]).join('')
  return `${body}${symbols[bytes[12] % symbols.length]}${(bytes[13] % 90) + 10}`
}

const schema = z.object({
  firstName: z.string().trim().min(1, 'Enter a first name'),
  lastName: z.string().trim(),
  email: z.string().trim().email('Enter a valid email address'),
  role: z.enum(['ADMIN', 'MANAGER', 'CHEF', 'WAITER']),
  branchId: z.string(),
  password: z.string().min(8, 'At least 8 characters'),
}).refine((values) => values.role === 'ADMIN' || values.branchId, { path: ['branchId'], message: 'Choose a branch for this role' })

type Values = z.infer<typeof schema>

type Created = { email: string; role: StaffRole; password: string; name: string }

function PasswordField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [shown, setShown] = useState(false)
  return (
    <div className="flex gap-2">
      <div className="relative min-w-0 flex-1">
        <Input id="staff-password" readOnly type={shown ? 'text' : 'password'} value={value} onChange={(event) => onChange(event.target.value)} className="pr-10 font-mono" />
        <button
          type="button"
          onClick={() => setShown((current) => !current)}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
          aria-label={shown ? 'Hide password' : 'Show password'}
        >
          {shown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      <Tip content="Generate another">
        <Button type="button" variant="secondary" size="icon" onClick={() => onChange(generatePassword())} aria-label="Generate password"><RefreshCw /></Button>
      </Tip>
    </div>
  )
}

function RevealedPassword({ value }: { value: string }) {
  const [shown, setShown] = useState(false)
  return (
    <div className="flex items-center gap-2">
      <code className="min-w-0 flex-1 truncate rounded bg-background px-2 py-1.5 font-mono text-sm">{shown ? value : '••••••••••••'}</code>
      <Tip content={shown ? 'Hide password' : 'Show password'}>
        <Button type="button" variant="ghost" size="icon-sm" onClick={() => setShown((current) => !current)} aria-label={shown ? 'Hide password' : 'Show password'}>
          {shown ? <EyeOff /> : <Eye />}
        </Button>
      </Tip>
      <CopyButton value={value} label="Copy password" />
    </div>
  )
}

function CreateStaffSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { staff } = useAuth()
  const { branches, branchId } = useBranchScope()
  const roles = creatableRoles(staff?.user.role)
  // Only admins can read temporary passwords from the staff list.
  const canSeePasswordLater = staff?.user.role === 'ADMIN'
  const create = useCreateStaff()
  const [created, setCreated] = useState<Created | null>(null)
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { firstName: '', lastName: '', email: '', role: roles.includes('WAITER') ? 'WAITER' : roles[0], branchId: branchId ?? branches[0]?.id ?? '', password: generatePassword() },
  })
  const { errors } = form.formState
  const role = form.watch('role')

  const close = (next: boolean) => {
    if (!next) {
      setCreated(null)
      form.reset({ ...form.getValues(), firstName: '', lastName: '', email: '', password: generatePassword() })
    }
    onOpenChange(next)
  }

  const submit = form.handleSubmit(async (values) => {
    try {
      const user = await create.mutateAsync({
        firstName: values.firstName,
        lastName: values.lastName || undefined,
        email: values.email,
        password: values.password,
        role: values.role,
        branchId: values.role === 'ADMIN' ? undefined : values.branchId,
      })
      setCreated({ email: user.email ?? values.email, role: values.role, password: values.password, name: `${values.firstName} ${values.lastName}`.trim() })
      toast.success(`${values.firstName} can now sign in`)
    } catch (error) {
      form.setError('root', { message: errorMessage(error) })
    }
  })

  return (
    <Dialog open={open} onOpenChange={close}>
      <SheetContent>
        {created ? (
          <div className="flex h-full flex-col">
            <SheetHeader>
              <DialogTitle className="flex items-center gap-2"><CheckCircle2 className="size-5 text-success" /> Staff member created</DialogTitle>
              <DialogDescription>Share these credentials securely.{canSeePasswordLater && ' The same password stays on this row so you can reveal it later.'}</DialogDescription>
            </SheetHeader>
            <SheetBody className="grid content-start gap-5">
              <KeyValueList items={[
                { label: 'Name', value: created.name },
                { label: 'Role', value: <StatusBadge kind="role" value={created.role} /> },
                { label: 'Email', value: <span className="flex items-center gap-1">{created.email}<CopyButton value={created.email} label="Copy email" /></span> },
              ]} />
              <div className="rounded-md border border-warning/30 bg-warning-subtle p-3">
                <div className="mb-2 flex items-center gap-2 text-sm font-medium text-warning"><KeyRound className="size-4" /> Temporary password</div>
                <RevealedPassword value={created.password} />
                {!canSeePasswordLater && <p className="mt-2 text-xs font-medium text-warning">Copy this password now. You can't see it again after you close this.</p>}
                <p className="mt-2 text-xs text-muted-foreground">Ask them to change it after first sign-in once password change is available.</p>
              </div>
            </SheetBody>
            <SheetFooter><Button onClick={() => close(false)}>Done</Button></SheetFooter>
          </div>
        ) : (
          <form onSubmit={(event) => void submit(event)} className="flex h-full flex-col" noValidate>
            <SheetHeader>
              <DialogTitle>New staff member</DialogTitle>
              <DialogDescription>{staff?.user.role === 'MANAGER' ? 'Managers can add chefs and waiters to their branch.' : 'Create an account for any role.'}</DialogDescription>
            </SheetHeader>
            <SheetBody className="grid content-start gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="First name" htmlFor="staff-first" required error={errors.firstName?.message}>
                  <Input id="staff-first" autoFocus aria-invalid={Boolean(errors.firstName)} {...form.register('firstName')} />
                </Field>
                <Field label="Last name" htmlFor="staff-last">
                  <Input id="staff-last" {...form.register('lastName')} />
                </Field>
              </div>
              <Field label="Email" htmlFor="staff-email" required error={errors.email?.message}>
                <Input id="staff-email" type="email" autoComplete="off" aria-invalid={Boolean(errors.email)} {...form.register('email')} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Role" htmlFor="staff-role" required>
                  <Select id="staff-role" {...form.register('role')}>
                    {roles.map((option) => <option key={option} value={option}>{humanize(option)}</option>)}
                  </Select>
                </Field>
                <Field label="Branch" htmlFor="staff-branch" required={role !== 'ADMIN'} error={errors.branchId?.message} hint={role === 'ADMIN' ? 'Admins see all branches.' : undefined}>
                  <Select id="staff-branch" disabled={role === 'ADMIN'} aria-invalid={Boolean(errors.branchId)} {...form.register('branchId')}>
                    <option value="" disabled>Choose a branch</option>
                    {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                  </Select>
                </Field>
              </div>
              <Field label="Temporary password" htmlFor="staff-password" required error={errors.password?.message} hint={canSeePasswordLater ? 'Generated for you. Use the eye to reveal it. After you create the account, the same password stays on the staff list.' : 'Generated for you. Copy it when the account is created, because you can\'t see it again later.'}>
                <PasswordField value={form.watch('password')} onChange={(value) => form.setValue('password', value, { shouldValidate: true })} />
              </Field>
              {errors.root && <p className="rounded-md border border-danger/20 bg-danger-subtle px-3 py-2 text-sm text-danger" role="alert">{errors.root.message}</p>}
            </SheetBody>
            <SheetFooter>
              <Button type="button" variant="secondary" onClick={() => close(false)}>Cancel</Button>
              <Button type="submit" disabled={create.isPending}>{create.isPending && <Loader2 className="animate-spin" />} Create account</Button>
            </SheetFooter>
          </form>
        )}
      </SheetContent>
    </Dialog>
  )
}

const roles: StaffRole[] = ['ADMIN', 'MANAGER', 'CHEF', 'WAITER']

function fullName(member: StaffMember) {
  return [member.firstName, member.lastName].filter(Boolean).join(' ')
}

function StaffList() {
  const navigate = useNavigate()
  const scoped = useScopedHref()
  const { staff: session } = useAuth()
  const isAdmin = session?.user.role === 'ADMIN'
  const { branchId } = useBranchScope()
  const [params, setParams] = useSearchParams()
  const [target, setTarget] = useState<StaffMember | null>(null)
  const [passwordTarget, setPasswordTarget] = useState<StaffMember | null>(null)
  const update = useSetStaffActive()
  const issuePassword = useIssueTemporaryPassword()
  const role = roles.includes(params.get('role') as StaffRole) ? params.get('role')! : ''
  const status = params.get('status') === 'active' || params.get('status') === 'inactive' ? params.get('status')! : ''
  const staff = useStaffList({ branchId, role, status })

  const setFilter = (key: 'role' | 'status', value: string) =>
    setParams((current) => {
      const next = new URLSearchParams(current)
      if (value) next.set(key, value)
      else next.delete(key)
      next.delete('page')
      return next
    }, { replace: true })

  const columns = useMemo<DataTableColumn<StaffMember>[]>(() => [
    { id: 'name', header: 'Name', accessorFn: fullName, cell: ({ row }) => <span className="font-medium">{fullName(row.original)}</span> },
    { accessorKey: 'email', header: 'Email', cell: ({ row }) => row.original.email ?? '—' },
    { accessorKey: 'phone', header: 'Phone', cell: ({ row }) => row.original.phone ?? '—' },
    { accessorKey: 'role', header: 'Role', cell: ({ row }) => <StatusBadge kind="role" value={row.original.role} /> },
    ...(isAdmin ? [{
      id: 'password',
      header: 'Password',
      enableSorting: false,
      accessorFn: (member) => member.temporaryPassword ?? '',
      cell: ({ row }) => row.original.temporaryPassword
        ? <RevealedPassword value={row.original.temporaryPassword} />
        : (
          <Button variant="ghost" size="sm" onClick={() => setPasswordTarget(row.original)}>
            <KeyRound /> Issue new
          </Button>
        ),
    } satisfies DataTableColumn<StaffMember>] : []),
    {
      id: 'lastLoginAt',
      header: 'Last login',
      accessorFn: (member) => member.lastLoginAt ?? '',
      cell: ({ row }) => <span className="text-muted-foreground">{row.original.lastLoginAt ? formatDateTime(row.original.lastLoginAt) : 'Never'}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      accessorFn: (member) => member.isActive,
      cell: ({ row }) => <Badge tone={row.original.isActive ? 'success' : 'neutral'} dot>{row.original.isActive ? 'Active' : 'Inactive'}</Badge>,
    },
    ...(isAdmin ? [{
      id: 'actions',
      header: '',
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => {
        const self = row.original.id === session?.user.id
        const label = row.original.isActive ? 'Deactivate' : 'Reactivate'
        const button = (
          <Button
            variant="secondary"
            size="sm"
            disabled={self}
            onClick={() => setTarget(row.original)}
          >
            {row.original.isActive ? <UserX /> : null}
            {label}
          </Button>
        )
        return self ? <Tip content="You can't deactivate your own account"><span>{button}</span></Tip> : button
      },
    } satisfies DataTableColumn<StaffMember>] : []),
  ], [isAdmin, session?.user.id])

  if (staff.isError) {
    return <div className="rounded-lg border bg-card"><ErrorState error={staff.error} onRetry={() => void staff.refetch()} /></div>
  }

  return (
    <>
    <DataTable
      id="staff"
      data={staff.data ?? []}
      columns={columns}
      loading={staff.isLoading}
      rowId={(member) => member.id}
      onRowClick={(member) => navigate(scoped(`/staff/${member.id}`))}
      searchPlaceholder="Search name or email…"
      exportName="staff"
      toolbar={
        <>
          <Select value={role} onChange={(event) => setFilter('role', event.target.value)} className="h-8 w-36" aria-label="Filter by role">
            <option value="">All roles</option>
            {roles.map((option) => <option key={option} value={option}>{humanize(option)}</option>)}
          </Select>
          <Select value={status} onChange={(event) => setFilter('status', event.target.value)} className="h-8 w-36" aria-label="Filter by status">
            <option value="">Any status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        </>
      }
      empty={<EmptyState icon={UsersRound} title="No staff in this branch" description="Create an account to let someone sign in." />}
    />
    <Dialog open={Boolean(passwordTarget)} onOpenChange={(open) => !open && setPasswordTarget(null)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Issue a new password for {passwordTarget ? fullName(passwordTarget) : 'this account'}?</DialogTitle>
          <DialogDescription>
            This account was created before passwords were stored, so the original one cannot be shown. This replaces their sign-in password with a new temporary password you can reveal from the list.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="secondary" onClick={() => setPasswordTarget(null)}>Cancel</Button>
          <Button
            disabled={issuePassword.isPending}
            onClick={() => {
              if (!passwordTarget) return
              issuePassword.mutate(passwordTarget.id, {
                onSuccess: () => {
                  toast.success(`New password saved for ${fullName(passwordTarget)}`)
                  setPasswordTarget(null)
                },
                onError: (error) => toast.error(errorMessage(error)),
              })
            }}
          >
            {issuePassword.isPending && <Loader2 className="animate-spin" />}
            Issue password
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <Dialog open={Boolean(target)} onOpenChange={(open) => !open && setTarget(null)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{target?.isActive ? 'Deactivate' : 'Reactivate'} {target ? fullName(target) : 'this account'}?</DialogTitle>
          <DialogDescription>
            {target?.isActive
              ? 'They will not be able to sign in. A session that is already open ends when its access token expires, within 15 minutes.'
              : 'They will be able to sign in again with their existing password.'}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="secondary" onClick={() => setTarget(null)}>Cancel</Button>
          <Button
            variant={target?.isActive ? 'destructive' : 'default'}
            disabled={update.isPending}
            onClick={() => {
              if (!target) return
              update.mutate({ id: target.id, isActive: !target.isActive }, {
                onSuccess: () => {
                  toast.success(`${fullName(target)} ${target.isActive ? 'deactivated' : 'reactivated'}`)
                  setTarget(null)
                },
                onError: (error) => toast.error(errorMessage(error)),
              })
            }}
          >
            {update.isPending && <Loader2 className="animate-spin" />}
            {target?.isActive ? 'Deactivate' : 'Reactivate'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  )
}

export function StaffPage() {
  const [open, setOpen] = useCreateParam()
  return (
    <>
      <PageHeader
        title="Staff"
        crumbs={[{ label: 'Staff' }]}
        description="Accounts for admins, managers, chefs, and waiters."
        actions={<Button onClick={() => setOpen(true)}><UserPlus /> New staff member</Button>}
      />
      <StaffList />
      <CreateStaffSheet open={open} onOpenChange={setOpen} />
    </>
  )
}
