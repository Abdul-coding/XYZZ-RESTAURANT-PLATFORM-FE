import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export type LiveState = 'connecting' | 'live' | 'offline'

export function LiveBadge({ state }: { state: LiveState }) {
  const label = state === 'live' ? 'Live' : state === 'offline' ? 'Reconnecting' : 'Connecting'
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium',
        state === 'live' && 'bg-success-subtle text-success',
        state === 'offline' && 'bg-warning-subtle text-warning',
        state === 'connecting' && 'bg-muted text-muted-foreground',
      )}
    >
      <span className={cn('size-1.5 rounded-full bg-current', state === 'live' && 'animate-pulse')} aria-hidden />
      {label}
    </span>
  )
}

const chipTones = {
  info: 'bg-info-subtle text-info',
  warning: 'bg-warning-subtle text-warning',
  neutral: 'bg-muted text-foreground',
}

export function TableChip({ table, tone = 'neutral' }: { table?: number | string; tone?: keyof typeof chipTones }) {
  return (
    <span className={cn('grid size-13 shrink-0 place-content-center rounded-xl text-center leading-none', chipTones[tone])}>
      <span className="text-[10px] font-medium tracking-wide">TABLE</span>
      <strong className="mt-0.5 text-xl font-bold">{table ?? '—'}</strong>
    </span>
  )
}

export function OpsSection({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <section className="space-y-2.5">
      <h2 className="flex items-center gap-2 text-[13px] font-semibold text-muted-foreground">
        {title}
        {count !== undefined && count > 0 && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-foreground tabular">{count}</span>
        )}
      </h2>
      {children}
    </section>
  )
}

export function EmptyRow({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed px-4 py-5 text-center text-sm text-muted-foreground">{children}</p>
}
