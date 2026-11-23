import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Skeleton } from '@/components/ui/controls'
import { Tip } from '@/components/ui/menu'
import { cn } from '@/lib/utils'
import { useScopedHref } from '@/components/shell/useScopedHref'

export function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  loading,
  pending,
  to,
}: {
  label: string
  value?: ReactNode
  hint?: ReactNode
  icon: LucideIcon
  loading?: boolean
  /** Name of the backend endpoint this KPI is waiting on. */
  pending?: string
  to?: string
}) {
  const scoped = useScopedHref()
  const body = (
    <div
      className={cn(
        'group flex h-full flex-col gap-3 rounded-lg border bg-card p-4 shadow-xs transition-colors',
        to && 'hover:border-foreground/20',
      )}
    >
      <div className="flex items-center justify-between text-[13px] font-medium text-muted-foreground">
        <span>{label}</span>
        <Icon className="size-4 opacity-70" aria-hidden />
      </div>
      {loading ? (
        <Skeleton className="h-8 w-24" />
      ) : pending ? (
        <Tip content={`Waiting on ${pending}`}>
          <div className="w-fit text-2xl font-semibold tracking-tight text-muted-foreground/50">—</div>
        </Tip>
      ) : (
        <div className="tabular text-2xl font-semibold tracking-tight">{value}</div>
      )}
      <div className="text-xs text-muted-foreground">{pending ? 'Backend endpoint pending' : hint}</div>
    </div>
  )
  return to ? <Link to={scoped(to)} className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 rounded-lg">{body}</Link> : body
}
