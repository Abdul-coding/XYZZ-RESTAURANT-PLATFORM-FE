import { Download, ExternalLink } from 'lucide-react'
import { toast } from 'sonner'
import type { Order, RestaurantTable } from '@/api/types'
import { formatMoney } from '@/api/money'
import { tableQrPng } from '@/api/restaurant'
import { Button } from '@/components/ui/button'
import { Dialog, DialogDescription, DialogTitle, SheetBody, SheetContent, SheetFooter, SheetHeader } from '@/components/ui/dialog'
import { Tip } from '@/components/ui/menu'
import { AgeTimer, CopyButton, KeyValueList, Mono } from '@/components/domain/bits'
import { StatusBadge } from '@/components/domain/StatusBadge'
import { useAccessToken } from '@/lib/auth/auth'
import { formatDateTime } from '@/lib/format'
import { downloadBlob } from '@/lib/utils'
import { QrImage } from './QrImage'

export function useQrDownload() {
  const token = useAccessToken()
  return async (table: RestaurantTable, branchCode?: string) => {
    try {
      const blob = await tableQrPng(token, table.id)
      downloadBlob(blob, `${branchCode ?? 'table'}-table-${table.tableNumber}-qr.png`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not download the QR code')
    }
  }
}

export function TableSheet({
  table,
  orders = [],
  branchCode,
  onOpenChange,
}: {
  table: RestaurantTable | null
  orders?: Order[]
  branchCode?: string
  onOpenChange: (open: boolean) => void
}) {
  const download = useQrDownload()
  return (
    <Dialog open={Boolean(table)} onOpenChange={onOpenChange}>
      <SheetContent>
        {table && (
          <>
            <SheetHeader>
              <div className="flex items-center gap-2">
                <DialogTitle>Table {table.tableNumber}</DialogTitle>
                <StatusBadge kind="table" value={table.status} />
              </div>
              <DialogDescription>{branchCode ? `${branchCode} · ` : ''}Created {formatDateTime(table.createdAt)}</DialogDescription>
            </SheetHeader>
            <SheetBody className="grid gap-6">
              <div className="flex gap-4">
                <QrImage tableId={table.id} tableNumber={table.tableNumber} className="w-36 shrink-0" />
                <div className="grid min-w-0 content-start gap-2 text-sm">
                  <p className="font-medium">Customer link</p>
                  {table.qrUrl ? (
                    <div className="flex items-center gap-1">
                      <code className="truncate rounded bg-muted px-1.5 py-1 font-mono text-xs">{table.qrUrl}</code>
                      <CopyButton value={table.qrUrl} label="Copy customer URL" />
                    </div>
                  ) : (
                    <p className="text-muted-foreground">Not returned by the API.</p>
                  )}
                  <div className="mt-1 flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" onClick={() => void download(table, branchCode)}><Download /> PNG</Button>
                    {table.qrUrl && <Button asChild variant="ghost" size="sm"><a href={table.qrUrl} target="_blank" rel="noreferrer"><ExternalLink /> Open</a></Button>}
                  </div>
                </div>
              </div>

              <section>
                <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">Active orders</h3>
                {orders.length === 0 ? (
                  <p className="rounded-md border border-dashed px-3 py-4 text-sm text-muted-foreground">No orders in the kitchen for this table.</p>
                ) : (
                  <ul className="divide-y rounded-md border">
                    {orders.map((order) => (
                      <li key={order.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                        <span className="font-mono text-[12.5px] font-medium">{order.orderNumber}</span>
                        <StatusBadge kind="order" value={order.status} />
                        <span className="ml-auto tabular">{formatMoney(order.totalAmount)}</span>
                        <AgeTimer since={order.createdAt} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section>
                <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">Details</h3>
                <KeyValueList items={[
                  { label: 'Table ID', value: <Mono>{table.id}</Mono> },
                  { label: 'QR token', value: <Mono className="break-all">{table.qrToken}</Mono> },
                  { label: 'Session', value: <span className="text-muted-foreground">Needs admin session endpoint</span> },
                ]} />
              </section>
            </SheetBody>
            <SheetFooter>
              <Tip content="Waiting on PATCH /admin/tables/:id">
                <span><Button variant="secondary" size="sm" disabled>{table.status === 'OUT_OF_SERVICE' ? 'Back in service' : 'Set out of service'}</Button></span>
              </Tip>
              <Tip content="Waiting on admin session close endpoint">
                <span><Button variant="secondary" size="sm" disabled>Force-close session</Button></span>
              </Tip>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Dialog>
  )
}
