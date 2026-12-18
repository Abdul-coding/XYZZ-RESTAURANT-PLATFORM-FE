import { Minus, Plus, Search, UtensilsCrossed } from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatMoney } from '../../api/money'
import type { MenuCategory, MenuItem } from '../../api/types'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import type { CartLine } from './TableSession'

const tints = ['bg-amber-50', 'bg-emerald-50', 'bg-rose-50', 'bg-sky-50', 'bg-violet-50', 'bg-orange-50']

function hasOptions(item: MenuItem) {
  return item.variants.some((variant) => variant.isAvailable) || item.addonGroups.some((group) => group.addons.length > 0)
}

export function MenuBoard({
  categories,
  quantities,
  onAdd,
  onRemoveOne,
}: {
  categories: MenuCategory[]
  quantities: Record<string, number>
  onAdd: (line: CartLine) => void
  onRemoveOne: (menuItemId: string) => void
}) {
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState('')
  const [detail, setDetail] = useState<MenuItem | null>(null)

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return categories
      .filter((category) => !picked || category.id === picked)
      .map((category) => ({
        ...category,
        items: category.items.filter((item) => !needle
          || item.name.toLowerCase().includes(needle)
          || (item.description ?? '').toLowerCase().includes(needle)),
      }))
      .filter((category) => category.items.length > 0)
  }, [categories, query, picked])

  if (!categories.length) {
    return <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">The menu isn't ready yet. Please ask a member of staff.</p>
  }

  function quickAdd(item: MenuItem) {
    if (hasOptions(item)) {
      setDetail(item)
      return
    }
    onAdd({ menuItemId: item.id, quantity: 1, label: item.name, unitPrice: Number(item.basePrice) })
  }

  return (
    <>
      <div className="space-y-3">
        <label className="flex h-11 items-center gap-2 rounded-xl bg-muted px-3 text-muted-foreground focus-within:ring-2 focus-within:ring-ring/40">
          <Search className="size-4.5 shrink-0" aria-hidden />
          <input
            className="min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground"
            placeholder="Search dishes"
            aria-label="Search dishes"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" aria-label="Menu categories">
          {[{ id: '', name: 'All' }, ...categories].map((category) => (
            <button
              key={category.id || 'all'}
              type="button"
              aria-pressed={picked === category.id}
              onClick={() => setPicked(category.id)}
              className={cn(
                'h-9 shrink-0 rounded-full border px-3.5 text-sm font-medium',
                picked === category.id ? 'border-foreground bg-foreground text-background' : 'bg-card text-foreground/80 hover:bg-muted',
              )}
            >
              {category.name}
            </button>
          ))}
        </nav>
      </div>

      {visible.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">No dishes match "{query}".</p>}

      {visible.map((category, categoryIndex) => (
        <section key={category.id} className="space-y-3">
          <h2 className="text-[15px] font-semibold">
            {category.name} <span className="font-normal text-muted-foreground">· {category.items.length}</span>
          </h2>
          {category.items.map((item, index) => {
            const qty = quantities[item.id] ?? 0
            const options = hasOptions(item)
            return (
              <article key={item.id} className="flex gap-3 rounded-2xl border bg-card p-3">
                <button
                  type="button"
                  onClick={() => setDetail(item)}
                  className={cn('grid size-21 shrink-0 place-items-center overflow-hidden rounded-xl', tints[(categoryIndex + index) % tints.length])}
                  aria-label={`About ${item.name}`}
                >
                  {item.imageUrl
                    ? <img src={item.imageUrl} alt="" className="size-full object-cover" />
                    : <UtensilsCrossed className="size-7 text-foreground/40" aria-hidden />}
                </button>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <button type="button" className="text-left text-[15px] font-semibold leading-snug" onClick={() => setDetail(item)}>{item.name}</button>
                  {item.description && <p className="line-clamp-2 text-[13px] leading-snug text-muted-foreground">{item.description}</p>}
                  <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                    <span className="font-semibold tabular">{formatMoney(item.basePrice)}{options && <span className="ml-1 text-xs font-normal text-muted-foreground">onwards</span>}</span>
                    {qty > 0 && !options ? (
                      <div className="flex h-9 items-center rounded-lg bg-primary text-primary-foreground">
                        <button type="button" className="grid size-9 place-items-center" aria-label={`Remove one ${item.name}`} onClick={() => onRemoveOne(item.id)}><Minus className="size-4" /></button>
                        <span className="min-w-4 text-center text-sm font-semibold tabular">{qty}</span>
                        <button type="button" className="grid size-9 place-items-center" aria-label={`Add one ${item.name}`} onClick={() => quickAdd(item)}><Plus className="size-4" /></button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => quickAdd(item)}
                        className="h-9 rounded-lg border border-primary/25 bg-primary-subtle px-4 text-sm font-semibold text-primary"
                      >
                        {qty > 0 ? `Add · ${qty} in cart` : 'Add'}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </section>
      ))}

      <Dialog open={detail !== null} onOpenChange={(open) => !open && setDetail(null)}>
        {detail && (
          <DialogContent className="max-sm:bottom-0 max-sm:top-auto max-sm:w-full max-sm:max-w-none max-sm:translate-y-0 max-sm:rounded-b-none">
            <ItemSheet item={detail} onAdd={(line) => { onAdd(line); setDetail(null) }} />
          </DialogContent>
        )}
      </Dialog>
    </>
  )
}

function ItemSheet({ item, onAdd }: { item: MenuItem; onAdd: (line: CartLine) => void }) {
  const [variantId, setVariantId] = useState('')
  const [addonIds, setAddonIds] = useState<string[]>([])
  const [quantity, setQuantity] = useState(1)
  const variants = item.variants.filter((entry) => entry.isAvailable)
  const variant = variants.find((entry) => entry.id === variantId)
  const addons = item.addonGroups.flatMap((group) => group.addons)
  const chosen = addons.filter((addon) => addonIds.includes(addon.id))
  const unitPrice = Number(variant?.price ?? item.basePrice) + chosen.reduce((sum, addon) => sum + Number(addon.price), 0)
  const missing = item.addonGroups.find((group) => group.addons.filter((addon) => addonIds.includes(addon.id)).length < group.minSelection)

  function toggleAddon(groupMax: number, groupAddonIds: string[], id: string) {
    setAddonIds((current) => {
      if (current.includes(id)) return current.filter((entry) => entry !== id)
      const inGroup = current.filter((entry) => groupAddonIds.includes(entry))
      // At the group's limit, swap the oldest pick out instead of refusing the tap.
      const trimmed = groupMax > 0 && inGroup.length >= groupMax ? current.filter((entry) => entry !== inGroup[0]) : current
      return [...trimmed, id]
    })
  }

  return (
    <div className="grid gap-4">
      <DialogHeader>
        <DialogTitle className="text-lg">{item.name}</DialogTitle>
        <DialogDescription>{item.description || 'Freshly made to order.'}</DialogDescription>
      </DialogHeader>

      {variants.length > 0 && (
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-semibold">Size</legend>
          {[{ id: '', name: 'Regular', price: item.basePrice }, ...variants].map((entry) => (
            <label key={entry.id || 'base'} className={cn('flex h-12 cursor-pointer items-center gap-3 rounded-xl border px-3', variantId === entry.id && 'border-primary bg-primary-subtle')}>
              <input type="radio" name="variant" className="size-4 accent-primary" checked={variantId === entry.id} onChange={() => setVariantId(entry.id)} />
              <span className="flex-1 text-sm font-medium">{entry.name}</span>
              <span className="text-sm tabular">{formatMoney(entry.price)}</span>
            </label>
          ))}
        </fieldset>
      )}

      {item.addonGroups.map((group) => {
        const available = group.addons.filter((addon) => addon.isAvailable)
        if (!available.length) return null
        const ids = group.addons.map((addon) => addon.id)
        return (
          <fieldset key={group.id} className="grid gap-2">
            <legend className="mb-2 flex w-full justify-between text-sm font-semibold">
              {group.name}
              <span className="text-xs font-normal text-muted-foreground">
                {group.minSelection > 0 ? `Pick ${group.minSelection}–${group.maxSelection}` : `Up to ${group.maxSelection}`}
              </span>
            </legend>
            {available.map((addon) => (
              <label key={addon.id} className={cn('flex h-12 cursor-pointer items-center gap-3 rounded-xl border px-3', addonIds.includes(addon.id) && 'border-primary bg-primary-subtle')}>
                <input type="checkbox" className="size-4 accent-primary" checked={addonIds.includes(addon.id)} onChange={() => toggleAddon(group.maxSelection, ids, addon.id)} />
                <span className="flex-1 text-sm font-medium">{addon.name}</span>
                <span className="text-sm text-muted-foreground tabular">+{formatMoney(addon.price)}</span>
              </label>
            ))}
          </fieldset>
        )
      })}

      <div className="flex items-center gap-3">
        <div className="flex h-12 items-center rounded-xl border">
          <button type="button" className="grid size-12 place-items-center text-primary disabled:opacity-40" aria-label="One less" disabled={quantity <= 1} onClick={() => setQuantity((q) => Math.max(1, q - 1))}><Minus className="size-4" /></button>
          <span className="min-w-6 text-center font-semibold tabular">{quantity}</span>
          <button type="button" className="grid size-12 place-items-center text-primary disabled:opacity-40" aria-label="One more" disabled={quantity >= 50} onClick={() => setQuantity((q) => Math.min(50, q + 1))}><Plus className="size-4" /></button>
        </div>
        <Button
          className="h-12 flex-1 rounded-xl text-base font-semibold"
          disabled={Boolean(missing)}
          onClick={() => onAdd({
            menuItemId: item.id,
            variantId: variantId || undefined,
            quantity,
            addonIds: addonIds.length ? addonIds : undefined,
            label: item.name,
            detail: [variant?.name, ...chosen.map((addon) => addon.name)].filter(Boolean).join(', ') || undefined,
            unitPrice,
          })}
        >
          {missing ? `Choose ${missing.name}` : `Add · ${formatMoney(unitPrice * quantity)}`}
        </Button>
      </div>
    </div>
  )
}
