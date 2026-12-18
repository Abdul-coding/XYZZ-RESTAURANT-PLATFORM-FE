import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { errorMessage } from '@/components/domain/States'
import { useDeleteMenuItem } from '../../queries'

export function DeleteMenuItemDialog({ branchId, item, onOpenChange, onDeleted }: {
  branchId: string
  item: { id: string; name: string } | null
  onOpenChange: (open: boolean) => void
  onDeleted?: () => void
}) {
  const remove = useDeleteMenuItem(branchId)

  const confirm = () => {
    if (!item) return
    remove.mutate(item.id, {
      onSuccess: () => {
        toast.success(`“${item.name}” deleted`)
        onOpenChange(false)
        onDeleted?.()
      },
      onError: (error) => toast.error(errorMessage(error)),
    })
  }

  return (
    <Dialog open={item !== null} onOpenChange={(open) => !remove.isPending && onOpenChange(open)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Delete “{item?.name}”?</DialogTitle>
          <DialogDescription>
            Customers and staff will no longer see this item. Past orders and bills that include it are kept. To hide it for a while instead, turn off Available.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={remove.isPending}>Cancel</Button>
          <Button variant="destructive" onClick={confirm} disabled={remove.isPending}>
            {remove.isPending && <Loader2 className="animate-spin" />}
            Delete item
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
