import { useState } from 'react'
import { formatMoney } from '../../api/money'
import { getMenuItem } from '../../api/restaurant'
import type { CartItemInput, MenuCategory, MenuItem } from '../../api/types'
import { messageOf, Notice } from '../../components/Notice'

export function MenuBoard({
  categories,
  onAdd,
}: {
  categories: MenuCategory[]
  onAdd: (item: CartItemInput, label: string) => void
}) {
  const [detail, setDetail] = useState<MenuItem | null>(null)
  const [error, setError] = useState('')

  async function showItem(id: string) {
    setError('')
    try {
      setDetail(await getMenuItem(id))
    } catch (caught) {
      setError(messageOf(caught))
    }
  }

  if (!categories.length) {
    return <p>This branch has no dishes yet. A manager can add them on the floor screen.</p>
  }

  return (
    <>
      <Notice error={error} />
      {categories.map((category) => (
        <section key={category.id}>
          <h2>{category.name}</h2>
          {category.items.map((item) => (
            <ItemRow key={item.id} item={item} onAdd={onAdd} onOpen={() => void showItem(item.id)} />
          ))}
        </section>
      ))}
      {detail && (
        <section className="card">
          <h2>{detail.name}</h2>
          <p>{detail.description || 'No description'}</p>
          <p>{formatMoney(detail.basePrice)}</p>
          <button type="button" className="secondary" onClick={() => setDetail(null)}>Close</button>
        </section>
      )}
    </>
  )
}

function ItemRow({
  item,
  onAdd,
  onOpen,
}: {
  item: MenuItem
  onAdd: (item: CartItemInput, label: string) => void
  onOpen: () => void
}) {
  const [variantId, setVariantId] = useState('')
  const [addonIds, setAddonIds] = useState<string[]>([])
  const [quantity, setQuantity] = useState(1)
  const variant = item.variants.find((entry) => entry.id === variantId)

  function toggleAddon(id: string) {
    setAddonIds((current) => current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id])
  }

  return (
    <article className="card">
      <button type="button" className="link" onClick={onOpen}>{item.name}</button>
      <p>{formatMoney(variant?.price ?? item.basePrice)}</p>
      {item.variants.length > 0 && (
        <label>
          Variant
          <select value={variantId} onChange={(event) => setVariantId(event.target.value)}>
            <option value="">Base</option>
            {item.variants.filter((entry) => entry.isAvailable).map((entry) => (
              <option key={entry.id} value={entry.id}>{entry.name} · {formatMoney(entry.price)}</option>
            ))}
          </select>
        </label>
      )}
      {item.addonGroups.map((group) => (
        <fieldset key={group.id}>
          <legend>{group.name} ({group.minSelection}–{group.maxSelection})</legend>
          {group.addons.filter((addon) => addon.isAvailable).map((addon) => (
            <label key={addon.id} className="check">
              <input
                type="checkbox"
                checked={addonIds.includes(addon.id)}
                onChange={() => toggleAddon(addon.id)}
              />
              {addon.name} · {formatMoney(addon.price)}
            </label>
          ))}
        </fieldset>
      ))}
      <div className="row">
        <label>
          Qty
          <input
            type="number"
            min={1}
            max={50}
            value={quantity}
            onChange={(event) => setQuantity(Number(event.target.value))}
          />
        </label>
        <button
          type="button"
          onClick={() => onAdd({
            menuItemId: item.id,
            variantId: variantId || undefined,
            quantity,
            addonIds: addonIds.length ? addonIds : undefined,
          }, item.name)}
        >
          Add
        </button>
      </div>
    </article>
  )
}
