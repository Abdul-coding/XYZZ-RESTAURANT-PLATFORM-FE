import { QrCode } from 'lucide-react'
import { Skeleton } from '@/components/ui/controls'
import { useObjectUrl } from '@/lib/hooks'
import { cn } from '@/lib/utils'
import { useTableQr } from '../queries'

export function QrImage({ tableId, tableNumber, className }: { tableId: string; tableNumber: number; className?: string }) {
  const { data, isLoading, isError } = useTableQr(tableId)
  const url = useObjectUrl(data)
  if (isLoading) return <Skeleton className={cn('aspect-square', className)} />
  if (isError || !url) {
    return (
      <div className={cn('flex aspect-square items-center justify-center rounded-md border border-dashed bg-muted text-muted-foreground', className)}>
        <QrCode className="size-6" aria-label="QR unavailable" />
      </div>
    )
  }
  return <img src={url} alt={`QR code for table ${tableNumber}`} className={cn('aspect-square rounded-md border bg-white object-contain p-1', className)} />
}
