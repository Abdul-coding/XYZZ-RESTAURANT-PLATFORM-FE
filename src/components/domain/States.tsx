import { AlertTriangle, Construction, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { ApiError } from '@/api/client'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon
  title: string
  description?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-3 px-6 py-14 text-center', className)}>
      <div className="flex size-10 items-center justify-center rounded-full border bg-muted">
        <Icon className="size-5 text-muted-foreground" aria-hidden />
      </div>
      <div className="grid gap-1">
        <p className="text-sm font-medium">{title}</p>
        {description && <p className="max-w-sm text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  )
}

export function errorMessage(error: unknown) {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error) return error.message
  return 'Something went wrong'
}

export function ErrorState({ error, onRetry, className }: { error: unknown; onRetry?: () => void; className?: string }) {
  const code = error instanceof ApiError ? error.code : undefined
  return (
    <div className={cn('flex flex-col items-center gap-3 px-6 py-12 text-center', className)} role="alert">
      <div className="flex size-10 items-center justify-center rounded-full bg-danger-subtle">
        <AlertTriangle className="size-5 text-danger" aria-hidden />
      </div>
      <div className="grid gap-1">
        <p className="text-sm font-medium">Couldn't load this data</p>
        <p className="max-w-md text-sm text-muted-foreground">{errorMessage(error)}</p>
        {code && <p className="font-mono text-xs text-muted-foreground">{code}</p>}
      </div>
      {onRetry && <Button variant="secondary" size="sm" onClick={onRetry}>Try again</Button>}
    </div>
  )
}

export type PendingRoute = { method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'; path: string }

const methodTone: Record<PendingRoute['method'], string> = {
  GET: 'bg-info-subtle text-info',
  POST: 'bg-success-subtle text-success',
  PATCH: 'bg-warning-subtle text-warning',
  PUT: 'bg-warning-subtle text-warning',
  DELETE: 'bg-danger-subtle text-danger',
}

export function PendingEndpoint({
  routes,
  title = 'Backend endpoint pending',
  description,
  columns,
  compact,
}: {
  routes: PendingRoute[]
  title?: string
  description?: ReactNode
  /** Column labels to preview the shape of the table once data is available. */
  columns?: string[]
  compact?: boolean
}) {
  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      {columns && columns.length > 0 && (
        <div className="relative" aria-hidden>
          <div className="grid border-b bg-muted/50 px-4 py-2.5 text-xs font-medium text-muted-foreground" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}>
            {columns.map((column) => <span key={column} className="truncate pr-3">{column}</span>)}
          </div>
          {[0, 1, 2].map((row) => (
            <div key={row} className="grid border-b px-4 py-3" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}>
              {columns.map((column) => <span key={column} className="mr-6 h-2.5 rounded bg-muted" />)}
            </div>
          ))}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-card to-transparent" />
        </div>
      )}
      <div className={cn('flex flex-col items-center text-center', compact ? 'gap-2 px-4 py-5' : 'gap-3 px-6 py-10')}>
        {!compact && (
          <div className="flex size-10 items-center justify-center rounded-full border border-dashed bg-muted">
            <Construction className="size-5 text-muted-foreground" aria-hidden />
          </div>
        )}
        <div className="grid gap-1">
          <p className="flex items-center justify-center gap-1.5 text-sm font-medium">
            {compact && <Construction className="size-3.5 text-muted-foreground" aria-hidden />}
            {title}
          </p>
          <p className={cn('max-w-md text-muted-foreground', compact ? 'text-xs' : 'text-sm')}>
            {description ?? 'This screen is ready. It will show live data as soon as the API exposes the route below.'}
          </p>
        </div>
        <ul className="grid max-w-full gap-1.5">
          {routes.map((route) => (
            <li key={`${route.method} ${route.path}`} className="flex min-w-0 items-start gap-2 rounded-md border bg-background px-2.5 py-1.5 text-left">
              <span className={cn('shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold', methodTone[route.method])}>{route.method}</span>
              <code className="min-w-0 break-all font-mono text-xs leading-5">{route.path}</code>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
