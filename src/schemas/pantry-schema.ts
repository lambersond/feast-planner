import { z } from 'zod'
import { dateKeySchema } from './meal-plan-schema'
import { photosSchema } from './photo-schema'
import { MAX_ID, PANTRY_LIMITS as LIMITS } from '@/constants'

/**
 * Things to add to the pantry, as people write them, and `seenOn`, the day
 * someone said they have them: today for the browser, or on Undo the day
 * the item put back had. `always` is for Undo too, to put back something
 * that was always here as it was.
 */
export const addPantryItemsSchema = z.object({
  names: z
    .array(z.string().trim().min(1).max(LIMITS.length))
    .min(1)
    .max(LIMITS.perAdd),
  seenOn: dateKeySchema,
  always: z.boolean().optional(),
})

/**
 * Things in the pantry someone says they still have, by id, on the day
 * `today`, the browser's. Up to all of them at once, for "Still have all".
 */
export const stillHaveSchema = z.object({
  ids: z.array(z.number().int().positive().max(MAX_ID)).min(1).max(LIMITS.kept),
  today: dateKeySchema,
})

/** Whether something in the pantry is always here, as salt is. */
export const pantryItemSchema = z.object({ always: z.boolean() })

/**
 * Photos of a shop receipt for AI to read, top to bottom, with the same
 * rules as photos of a recipe.
 */
export const receiptPhotosSchema = photosSchema('Add a photo of the receipt.')
