import { KeyRound, LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tip } from '@/components/ui/menu'
import { KeyValueList, Mono } from '@/components/domain/bits'
import { PageHeader } from '@/components/domain/PageHeader'
import { StatusBadge } from '@/components/domain/StatusBadge'
import { useAuth } from '@/lib/auth/auth'
import { useBranchScope } from '@/lib/branch'

export function ProfilePage() {
  const { staff, signOut } = useAuth()
  const { branches } = useBranchScope()
  if (!staff) return null

  return (
    <>
      <PageHeader title="Profile" crumbs={[{ label: 'System' }, { label: 'Profile' }]} description="Your account details." />
      <div className="grid max-w-3xl gap-4">
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="flex size-14 items-center justify-center rounded-full bg-primary-subtle text-lg font-semibold text-primary">{staff.user.firstName.slice(0, 2).toUpperCase()}</div>
            <div>
              <div className="text-lg font-semibold">{staff.user.firstName}</div>
              <StatusBadge kind="role" value={staff.user.role} />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Account</CardTitle>
            <CardDescription>Email and phone appear once GET /auth/me exists.</CardDescription>
          </CardHeader>
          <CardContent>
            <KeyValueList items={[
              { label: 'User ID', value: <Mono>{staff.user.id}</Mono> },
              { label: 'Role', value: staff.user.role },
              { label: 'Branches', value: staff.user.role === 'ADMIN' ? 'All branches' : branches.map((branch) => branch.name).join(', ') || '—' },
            ]} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Security</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Tip content="Waiting on POST /auth/change-password"><span><Button variant="secondary" disabled><KeyRound /> Change password</Button></span></Tip>
            <Button variant="secondary" onClick={() => signOut()}><LogOut /> Sign out</Button>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
