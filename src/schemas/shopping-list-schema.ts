import { z } from 'zod'
import { dateKeySchema, mealSlotSchema } from './meal-plan-schema'
import { SHOPPING_ITEM_LIMITS as LIMITS } from '@/constants'

/** Makes the list from the meals planned from a day on, today for the browser. */
export const makeShoppingListSchema = z.object({ from: dateKeySchema })

/**
 * Checks an item off, or back on, in the shop from a day on, today for the
 * browser. Pages opened before the day was sent leave it out.
 */
export const checkItemSchema = z.object({
  checked: z.boolean(),
  from: dateKeySchema.optional(),
})

/**
 * Things to add to the list, as people write them, for the shop from a day
 * on, today for the browser.
 */
export const addItemsSchema = z.object({
  from: dateKeySchema,
  names: z
    .array(z.string().trim().min(1).max(LIMITS.length))
    .min(1)
    .max(LIMITS.perAdd),
})

const itemUsesSchema = z.object({
  meals: z.array(
    z.object({
      date: dateKeySchema,
      slot: mealSlotSchema,
      /** How much this meal needs. */
      amount: z.string(),
      /** The recipes in this meal that need it. */
      dishes: z.array(z.string()),
    }),
  ),
  dishes: z.array(
    z.object({
      recipeId: z.number().int(),
      title: z.string(),
      /** How much this recipe needs, for every meal it's planned for. */
      amount: z.string(),
      /** How many meals it's planned for. */
      meals: z.number().int(),
    }),
  ),
})

/** What each meal and each dish on the list needs of a thing to buy. */
export type ItemUses = z.infer<typeof itemUsesSchema>

/** What was kept of an item's uses, or none for a list made before them. */
export function readItemUses(value: unknown): ItemUses {
  const parsed = itemUsesSchema.safeParse(value)
  return parsed.success ? parsed.data : { meals: [], dishes: [] }
}
