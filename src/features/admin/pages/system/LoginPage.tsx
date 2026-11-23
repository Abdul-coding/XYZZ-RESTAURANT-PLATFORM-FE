import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, EyeOff, Info, Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { ApiError } from '@/api/client'
import { login } from '@/api/restaurant'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/input'
import { useAuth } from '@/lib/auth/auth'
import { opsHome } from '@/features/staff/StaffLayout'
import type { StaffRole } from '@/api/types'

const schema = z.object({
  email: z.string().trim().min(1, 'Enter your email').email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
})

type Values = z.infer<typeof schema>

function sameOriginPath(next: string | null) {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return null
  const url = new URL(next, window.location.origin)
  return url.origin === window.location.origin ? `${url.pathname}${url.search}` : null
}

function destination(role: StaffRole, next: string | null) {
  const safeNext = sameOriginPath(next)
  if (role === 'ADMIN' || role === 'MANAGER') return safeNext && !safeNext.startsWith('/ops') ? safeNext : '/dashboard'
  return safeNext?.startsWith('/ops') ? safeNext : opsHome[role]
}

export function LoginPage() {
  const { staff, signIn } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [showPassword, setShowPassword] = useState(false)
  const [formError, setFormError] = useState('')
  const reason = params.get('reason')
  const next = params.get('next')

  const { register, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  })

  useEffect(() => {
    document.title = 'Sign in · XYZZ Admin'
  }, [])

  if (staff) return <Navigate to={destination(staff.user.role, next)} replace />

  const onSubmit = handleSubmit(async (values) => {
    setFormError('')
    try {
      const result = await login(values.email, values.password)
      signIn({ accessToken: result.accessToken, user: result.user })
      navigate(destination(result.user.role, next), { replace: true })
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) setFormError('Email or password is incorrect.')
      else if (error instanceof ApiError && error.status === 429) setFormError('Too many attempts. Wait a minute and try again.')
      else setFormError(error instanceof Error ? error.message : 'Sign in failed.')
    }
  })

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <div className="hidden w-[44%] flex-col justify-between border-r bg-sidebar p-10 lg:flex">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-foreground">X</div>
          <span className="text-sm font-semibold">XYZZ Smart Restaurant</span>
        </div>
        <div className="max-w-sm">
          <p className="text-2xl font-semibold leading-snug tracking-tight">Run every branch from one place.</p>
          <p className="mt-3 text-sm text-muted-foreground">
            Live orders, kitchen throughput, menus, tables, and staff, scoped to the branches you manage.
          </p>
        </div>
        <p className="text-xs text-muted-foreground">© {new Date().getFullYear()} XYZZ</p>
      </div>

      <div className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2 lg:hidden">
            <div className="flex size-8 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-foreground">X</div>
            <span className="text-sm font-semibold">XYZZ Smart Restaurant</span>
          </div>
          <div className="mb-6 flex items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight">Sign in</h1>
            {import.meta.env.DEV && <span className="rounded border border-warning/30 bg-warning-subtle px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-warning">Dev</span>}
          </div>

          {reason === 'expired' && (
            <div className="mb-5 flex gap-2 rounded-md border border-info/20 bg-info-subtle px-3 py-2.5 text-sm text-info" role="status">
              <Info className="mt-0.5 size-4 shrink-0" />
              Your session expired. Sign in again to continue where you left off.
            </div>
          )}

          <form onSubmit={(event) => void onSubmit(event)} className="grid gap-4" noValidate>
            <Field label="Email" htmlFor="email" error={formState.errors.email?.message}>
              <Input id="email" type="email" autoComplete="username" autoFocus aria-invalid={Boolean(formState.errors.email)} {...register('email')} />
            </Field>
            <Field label="Password" htmlFor="password" error={formState.errors.password?.message}>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="pr-10"
                  aria-invalid={Boolean(formState.errors.password)}
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </Field>
            {formError && <p className="rounded-md border border-danger/20 bg-danger-subtle px-3 py-2 text-sm text-danger" role="alert">{formError}</p>}
            <Button type="submit" disabled={formState.isSubmitting} className="mt-1 w-full">
              {formState.isSubmitting && <Loader2 className="animate-spin" />}
              Sign in
            </Button>
          </form>
          <p className="mt-6 text-xs text-muted-foreground">
            Admins and managers land on the dashboard. Chefs and waiters are sent to their own apps.
          </p>
        </div>
      </div>
    </div>
  )
}
