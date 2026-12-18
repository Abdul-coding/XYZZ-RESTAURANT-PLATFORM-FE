import { Users } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/controls'
import { Mono } from '@/components/domain/bits'
import { PageHeader } from '@/components/domain/PageHeader'
import { EmptyState, ErrorState } from '@/components/domain/States'
import { StatusBadge, humanize } from '@/components/domain/StatusBadge'
import { formatDateTime } from '@/lib/format'
import { useAdminStaffUser } from '../../queries'

export function StaffDetailPage() {
  const { userId } = useParams()
  const staff = useAdminStaffUser(userId)
  const data = staff.data

  return (
    <>
      <PageHeader
        title={data ? [data.firstName, data.lastName].filter(Boolean).join(' ') : 'Staff member'}
        crumbs={[{ label: 'Staff', to: '/staff' }, { label: userId?.slice(0, 8) ?? '…' }]}
        meta={userId ? <Mono className="text-muted-foreground">{userId}</Mono> : undefined}
      />
      {staff.isLoading ? (
        <Skeleton className="h-64" />
      ) : staff.isError ? (
        <div className="rounded-lg border bg-card"><ErrorState error={staff.error} onRetry={() => void staff.refetch()} /></div>
      ) : !data ? (
        <EmptyState icon={Users} title="Staff member not found" description="They may be outside your branch scope." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <Card>
            <CardHeader><CardTitle>Profile</CardTitle></CardHeader>
            <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
              <div className="flex justify-between gap-3"><span className="text-muted-foreground">Role</span><StatusBadge kind="role" value={data.role} /></div>
              <div className="flex justify-between gap-3"><span className="text-muted-foreground">Status</span><span>{data.isActive ? 'Active' : 'Inactive'}</span></div>
              <div className="flex justify-between gap-3"><span className="text-muted-foreground">Email</span><span>{data.email ?? '—'}</span></div>
              <div className="flex justify-between gap-3"><span className="text-muted-foreground">Phone</span><span>{data.phone ?? '—'}</span></div>
              <div className="flex justify-between gap-3"><span className="text-muted-foreground">Last login</span><span>{formatDateTime(data.lastLoginAt)}</span></div>
              <div className="flex justify-between gap-3"><span className="text-muted-foreground">Created</span><span>{formatDateTime(data.createdAt)}</span></div>
              {data.temporaryPassword && (
                <div className="sm:col-span-2 flex justify-between gap-3"><span className="text-muted-foreground">Temporary password</span><span className="font-mono text-xs">{data.temporaryPassword}</span></div>
              )}
            </CardContent>
          </Card>
          <div className="grid content-start gap-4">
            <Card>
              <CardHeader><CardTitle>Branch assignments</CardTitle></CardHeader>
              <CardContent>
                {data.assignments.length === 0 ? <p className="text-sm text-muted-foreground">No assignments.</p> : (
                  <ul className="grid gap-2 text-sm">
                    {data.assignments.map((assignment) => (
                      <li key={assignment.id} className="rounded-md border px-3 py-2">
                        <div className="font-medium">{assignment.branch.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {assignment.waiterStatus ? humanize(assignment.waiterStatus) : '—'}
                          {' · '}
                          {assignment.activeOrders} active
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Audit</CardTitle></CardHeader>
              <CardContent>
                {data.audit.length === 0 ? <p className="text-sm text-muted-foreground">No recent events.</p> : (
                  <ul className="grid gap-2 text-xs">
                    {data.audit.map((entry) => (
                      <li key={entry.id} className="rounded-md border px-2 py-1.5">
                        <div className="font-mono">{entry.action}</div>
                        <div className="text-muted-foreground">{formatDateTime(entry.createdAt)}</div>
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
