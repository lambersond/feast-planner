import { z } from 'zod'
import { dateKeySchema } from './meal-plan-schema'
import { PANTRY_LIMITS as LIMITS } from '@/constants'

/**
 * Things to add to the pantry, as people write them, and `seenOn`, the day
 * someone said they have them: today for the browser, or on Undo the day
 * the item put back had.
 */
export const addPantryItemsSchema = z.object({
  names: z
    .array(z.string().trim().min(1).max(LIMITS.length))
    .min(1)
    .max(LIMITS.perAdd),
  seenOn: dateKeySchema,
})
