import { z } from 'zod'
import type { MenuItem } from '@/api/types'

const price = z.number({ error: 'Enter a price' }).min(0, 'Price cannot be negative')

function isHttpUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

export const itemSchema = z.object({
  name: z.string().trim().min(1, 'Enter an item name').max(120, 'Keep it under 120 characters'),
  description: z.string().trim().max(500, 'Keep it under 500 characters'),
  categoryId: z.string().min(1, 'Choose a category'),
  imageUrl: z.string().trim().refine((value) => value === '' || isHttpUrl(value), 'Enter a full http(s) URL'),
  basePrice: price,
  variants: z.array(z.object({
    name: z.string().trim().min(1, 'Name the variant'),
    price,
  })),
  addonGroups: z.array(z.object({
    name: z.string().trim().min(1, 'Name the group'),
    isRequired: z.boolean(),
    minSelection: z.number({ error: 'Enter a number' }).int().min(0, 'Must be 0 or more'),
    maxSelection: z.number({ error: 'Enter a number' }).int().min(1, 'Must be at least 1'),
    addons: z.array(z.object({
      name: z.string().trim().min(1, 'Name the add-on'),
      price,
    })).min(1, 'Add at least one add-on'),
  }).superRefine((group, ctx) => {
    if (group.minSelection > group.maxSelection) {
      ctx.addIssue({ code: 'custom', path: ['minSelection'], message: 'Min cannot be more than max' })
    }
    if (group.maxSelection > group.addons.length) {
      ctx.addIssue({ code: 'custom', path: ['maxSelection'], message: `Max cannot exceed the ${group.addons.length} add-on${group.addons.length === 1 ? '' : 's'}` })
    }
    if (group.isRequired && group.minSelection < 1) {
      ctx.addIssue({ code: 'custom', path: ['minSelection'], message: 'Required groups need a min of at least 1' })
    }
  })),
})

export type ItemValues = z.infer<typeof itemSchema>

export const emptyItem: ItemValues = {
  name: '',
  description: '',
  categoryId: '',
  imageUrl: '',
  basePrice: 0,
  variants: [],
  addonGroups: [],
}

export function toFormValues(item: MenuItem): ItemValues {
  return {
    name: item.name,
    description: item.description ?? '',
    categoryId: item.categoryId ?? '',
    imageUrl: item.imageUrl ?? '',
    basePrice: Number(item.basePrice),
    variants: item.variants.map((variant) => ({ name: variant.name, price: Number(variant.price) })),
    addonGroups: item.addonGroups.map((group) => ({
      name: group.name,
      isRequired: group.isRequired ?? group.minSelection > 0,
      minSelection: group.minSelection,
      maxSelection: group.maxSelection,
      addons: group.addons.map((addon) => ({ name: addon.name, price: Number(addon.price) })),
    })),
  }
}
