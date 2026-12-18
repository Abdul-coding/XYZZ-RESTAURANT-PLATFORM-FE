import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, Users } from 'lucide-react'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import { formatMoney } from '@/api/money'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/controls'
import { Field, Input } from '@/components/ui/input'
import { Mono } from '@/components/domain/bits'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState, ErrorState, errorMessage } from '@/components/domain/States'
import { StatusBadge, humanize } from '@/components/domain/StatusBadge'
import { useScopedHref } from '@/components/shell/useScopedHref'
import { formatDateTime } from '@/lib/format'
import { useAdminCustomerDetail, useUpdateCustomer } from '../../queries'

const schema = z.object({
  name: z.string().max(120),
  phone: z.string().trim().min(1, 'Enter a phone number').max(32),
  email: z.string().trim().min(1, 'Enter an email').max(160).email('Enter a valid email address'),
})

type Values = z.infer<typeof schema>

export function CustomerDetailPage() {
  const { customerId } = useParams()
  const scoped = useScopedHref()
  const customer = useAdminCustomerDetail(customerId)
  const update = useUpdateCustomer()
  const data = customer.data
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', phone: '', email: '' },
  })

  useEffect(() => {
    if (!data) return
    form.reset({
      name: data.name ?? '',
      phone: data.phone ?? '',
      email: data.email ?? '',
    })
  }, [data, form])

  const submit = form.handleSubmit(async (values) => {
    if (!data) return
    try {
      await update.mutateAsync({
        id: data.id,
        name: values.name.trim(),
        phone: values.phone,
        email: values.email,
      })
      toast.success('Customer updated')
    } catch (error) {
      form.setError('root', { message: errorMessage(error) })
    }
  })

  return (
    <>
      <PageHeader
        title={data?.name?.trim() || data?.phone || 'Customer'}
        crumbs={[{ label: 'Customers & feedback' }, { label: 'Customers', to: '/customers' }, { label: customerId?.slice(0, 8) ?? '…' }]}
        meta={customerId ? <Mono className="text-muted-foreground">{customerId}</Mono> : undefined}
      />
      {customer.isLoading ? (
        <Skeleton className="h-72" />
      ) : customer.isError ? (
        <div className="rounded-lg border bg-card"><ErrorState error={customer.error} onRetry={() => void customer.refetch()} /></div>
      ) : !data ? (
        <EmptyState icon={Users} title="Customer not found" description="They may have been deleted or never visited your branch." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <div className="grid gap-4">
            <Card>
              <CardHeader><CardTitle>Profile</CardTitle></CardHeader>
              <CardContent>
                <form className="grid gap-4" onSubmit={(event) => void submit(event)} noValidate>
                  <Field label="Name" htmlFor="customer-name" error={form.formState.errors.name?.message}>
                    <Input id="customer-name" {...form.register('name')} />
                  </Field>
                  <Field label="Phone" htmlFor="customer-phone" required error={form.formState.errors.phone?.message}>
                    <Input id="customer-phone" {...form.register('phone')} />
                  </Field>
                  <Field label="Email" htmlFor="customer-email" required error={form.formState.errors.email?.message}>
                    <Input id="customer-email" type="email" {...form.register('email')} />
                  </Field>
                  {form.formState.errors.root && (
                    <p className="rounded-md border border-danger/20 bg-danger-subtle px-3 py-2 text-sm text-danger" role="alert">{form.formState.errors.root.message}</p>
                  )}
                  <div className="flex items-center gap-3 text-sm text-muted-foreground">
                    <StatusBadge kind="session" value={data.isBlocked ? 'CLOSED' : 'ACTIVE'} />
                    <span>Joined {formatDateTime(data.createdAt)}</span>
                    <Button type="submit" size="sm" disabled={update.isPending}>
                      {update.isPending && <Loader2 className="animate-spin" />} Save
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Visits</CardTitle></CardHeader>
              <CardContent>
                {data.sessions.length === 0 ? <p className="text-sm text-muted-foreground">No visits in scope.</p> : (
                  <ul className="divide-y rounded-md border text-sm">
                    {data.sessions.map((session) => (
                      <li key={session.id} className="flex items-center gap-3 px-3 py-2">
                        <span className="flex-1">{session.branch.name}{session.table ? ` · Table ${session.table.tableNumber}` : ''}</span>
                        {session.bill && <Link className="font-mono text-xs hover:underline" to={scoped(`/bills/${session.bill.id}`)}>{session.bill.billNumber}</Link>}
                        <span className="tabular text-muted-foreground">{formatMoney(session.totalSpend)}</span>
                        <span className="text-xs text-muted-foreground">{formatDateTime(session.startedAt)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Orders</CardTitle></CardHeader>
              <CardContent>
                {data.orders.length === 0 ? <p className="text-sm text-muted-foreground">No orders in scope.</p> : (
                  <ul className="divide-y rounded-md border text-sm">
                    {data.orders.map((order) => (
                      <li key={order.id} className="flex items-center gap-3 px-3 py-2">
                        <Link className="font-mono text-xs hover:underline" to={scoped(`/orders/${order.id}`)}>{order.orderNumber}</Link>
                        <StatusBadge kind="order" value={order.status} />
                        <span className="ml-auto tabular">{formatMoney(order.totalAmount)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
          <div className="grid content-start gap-4">
            <Card>
              <CardHeader><CardTitle>Complaints</CardTitle></CardHeader>
              <CardContent>
                {data.complaints.length === 0 ? <p className="text-sm text-muted-foreground">None.</p> : (
                  <ul className="grid gap-2 text-sm">
                    {data.complaints.map((complaint) => (
                      <li key={complaint.id}>
                        <Link className="font-medium hover:underline" to={scoped(`/complaints/${complaint.id}`)}>{humanize(complaint.category)}</Link>
                        <div className="text-xs text-muted-foreground">{complaint.order.orderNumber} · {humanize(complaint.status)}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Ratings</CardTitle></CardHeader>
              <CardContent>
                {data.ratings.length === 0 ? <p className="text-sm text-muted-foreground">None.</p> : (
                  <ul className="grid gap-2 text-sm">
                    {data.ratings.map((rating) => (
                      <li key={rating.id}>
                        <div className="font-medium">{rating.rating}/5 · {rating.order.orderNumber}</div>
                        <div className="text-xs text-muted-foreground">{rating.feedback?.trim() || 'No comment'}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </>
  )
}
