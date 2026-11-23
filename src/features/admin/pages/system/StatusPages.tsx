import { ChefHat, ConciergeBell, LockKeyhole, MapPinOff } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/domain/StatusBadge'
import { useAuth } from '@/lib/auth/auth'

function Centered({ icon, title, description, children }: { icon: ReactNode; title: string; description: ReactNode; children?: ReactNode }) {
  useEffect(() => {
    document.title = `${title} · XYZZ Admin`
  }, [title])
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-full border bg-muted">{icon}</div>
      <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">{description}</p>
      {children && <div className="mt-6 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  )
}

export function ForbiddenPage() {
  return (
    <Centered
      icon={<LockKeyhole className="size-5 text-muted-foreground" />}
      title="You don't have access to this page"
      description="Your role doesn't include this area of the dashboard. Ask an admin if you think you should have access."
    >
      <Button asChild variant="secondary"><Link to="/dashboard">Back to dashboard</Link></Button>
    </Centered>
  )
}

export function NotFoundPage() {
  return (
    <Centered
      icon={<MapPinOff className="size-5 text-muted-foreground" />}
      title="Page not found"
      description="The page you're looking for doesn't exist or has moved."
    >
      <Button asChild variant="secondary"><Link to="/dashboard">Back to dashboard</Link></Button>
    </Centered>
  )
}

export function WrongAppPage() {
  const { staff, signOut } = useAuth()
  const isChef = staff?.user.role === 'CHEF'
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-md rounded-xl border bg-card p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-primary-subtle">
          {isChef ? <ChefHat className="size-5 text-primary" /> : <ConciergeBell className="size-5 text-primary" />}
        </div>
        <h1 className="text-lg font-semibold">This dashboard is for admins and managers</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          You're signed in as {staff?.user.firstName}{' '}
          {staff && <StatusBadge kind="role" value={staff.user.role} className="align-middle" />}.
          Use the {isChef ? 'kitchen' : 'waiter'} app to manage your work.
        </p>
        <div className="mt-6 grid gap-2">
          <Button asChild><Link to={isChef ? '/ops/kitchen' : '/ops/service'}>Open the {isChef ? 'kitchen' : 'waiter'} app</Link></Button>
          <Button variant="ghost" onClick={() => signOut()}>Sign out</Button>
        </div>
      </div>
    </div>
  )
}
