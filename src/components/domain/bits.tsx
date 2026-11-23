import { Check, Copy } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Tip } from '@/components/ui/menu'
import { formatDuration, minutesSince } from '@/lib/format'
import { useNow } from '@/lib/hooks'
import { cn } from '@/lib/utils'

export const AGE_WARNING_MINUTES = 15
export const AGE_CRITICAL_MINUTES = 25

export function ageTone(minutes: number) {
  if (minutes >= AGE_CRITICAL_MINUTES) return 'critical'
  if (minutes >= AGE_WARNING_MINUTES) return 'warning'
  return 'normal'
}

export function AgeTimer({ since, className }: { since: string; className?: string }) {
  const now = useNow(15_000)
  const minutes = Math.max(0, minutesSince(since, now))
  const tone = ageTone(minutes)
  return (
    <span
      className={cn(
        'tabular inline-flex shrink-0 items-center whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-medium',
        tone === 'critical' && 'bg-danger-subtle text-danger',
        tone === 'warning' && 'bg-warning-subtle text-warning',
        tone === 'normal' && 'bg-muted text-muted-foreground',
        className,
      )}
      title={`Placed ${minutes} minutes ago`}
    >
      {formatDuration(minutes)}
    </span>
  )
}

export function CopyButton({ value, label = 'Copy' }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      toast.success('Copied to clipboard')
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error('Clipboard is not available in this browser')
    }
  }
  return (
    <Tip content={label}>
      <Button type="button" variant="ghost" size="icon-sm" onClick={copy} aria-label={label}>
        {copied ? <Check className="text-success" /> : <Copy />}
      </Button>
    </Tip>
  )
}

export function KeyValueList({ items, className }: { items: { label: string; value: ReactNode }[]; className?: string }) {
  return (
    <dl className={cn('grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[160px_1fr]', className)}>
      {items.map((item) => (
        <div key={item.label} className="contents">
          <dt className="text-muted-foreground">{item.label}</dt>
          <dd className="min-w-0 break-words">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Mono({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('font-mono text-[12.5px]', className)}>{children}</span>
}
