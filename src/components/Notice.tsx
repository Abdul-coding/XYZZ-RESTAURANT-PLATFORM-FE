import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export function messageOf(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong'
}

export function Notice({ error, status, className }: { error?: string; status?: string; className?: string }) {
  if (!error && !status) return null
  const Icon = error ? AlertTriangle : CheckCircle2
  return (
    <div
      role={error ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm',
        error ? 'border-danger/20 bg-danger-subtle text-danger' : 'border-success/20 bg-success-subtle text-success',
        className,
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{error || status}</span>
    </div>
  )
}
