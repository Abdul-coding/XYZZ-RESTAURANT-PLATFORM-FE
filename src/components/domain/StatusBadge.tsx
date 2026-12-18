import { Badge, type BadgeTone } from '@/components/ui/badge'

export type StatusKind =
  | 'order'
  | 'orderItem'
  | 'paymentIntent'
  | 'payment'
  | 'refund'
  | 'table'
  | 'waiter'
  | 'complaint'
  | 'session'
  | 'role'

const tones: Record<StatusKind, Record<string, BadgeTone>> = {
  order: { ORDER_PLACED: 'info', PREPARING: 'warning', READY: 'info', COMPLETED: 'success', CANCELLED: 'neutral' },
  orderItem: { ORDER_PLACED: 'info', PREPARING: 'warning', READY: 'info', DELIVERED: 'success', CANCELLED: 'neutral' },
  paymentIntent: { PAYMENT_PENDING: 'warning', PAYMENT_SUCCESS: 'success', FAILED: 'danger', CANCELLED: 'neutral' },
  payment: { PENDING: 'warning', SUCCESS: 'success', FAILED: 'danger', REFUNDED: 'neutral' },
  refund: { NONE: 'neutral', PARTIAL: 'warning', FULL: 'danger', PENDING: 'warning', PROCESSED: 'success', FAILED: 'danger' },
  table: { AVAILABLE: 'success', OCCUPIED: 'info', OUT_OF_SERVICE: 'neutral' },
  waiter: { IDLE: 'success', ENGAGED: 'warning', OFFLINE: 'neutral', AVAILABLE: 'success', BUSY: 'warning' },
  complaint: { OPEN: 'danger', IN_PROGRESS: 'warning', RESOLVED: 'success', CLOSED: 'neutral' },
  session: { ACTIVE: 'info', COMPLETED: 'neutral', CANCELLED: 'neutral', CLOSED: 'neutral' },
  role: { ADMIN: 'primary', MANAGER: 'info', CHEF: 'neutral', WAITER: 'neutral' },
}

export function humanize(value: string) {
  return value
    .toLowerCase()
    .split('_')
    .map((word, index) => (index === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word))
    .join(' ')
}

export function StatusBadge({ kind, value, className }: { kind: StatusKind; value: string; className?: string }) {
  const tone = tones[kind][value] ?? 'outline'
  return (
    <Badge tone={tone} dot={kind !== 'role'} className={className}>
      {humanize(value)}
    </Badge>
  )
}
