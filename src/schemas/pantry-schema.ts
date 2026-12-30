import { z } from 'zod'
import { dateKeySchema } from './meal-plan-schema'
import { photosSchema } from './photo-schema'
import {
  DAY_RANGE,
  MAX_ID,
  PANTRY_LIMITS as LIMITS,
  RECIPE_LIMITS,
} from '@/constants'

/**
 * A whole day the app takes, such as the day something expires on, which
 * can be years ahead. A date alone takes the year 0001.
 */
export const appDaySchema = dateKeySchema.refine(
  day => day >= DAY_RANGE.first && day <= DAY_RANGE.last,
)

/**
 * Things to add to the pantry, as people write them, and `seenOn`, the day
 * someone said they have them: today for the browser, or on Undo the day
 * the item put back had. `always`, `storedOn` and `expiresOn` are for Undo
 * too, to put back what it takes back as it was. They're kept only for new
 * things.
 */
export const addPantryItemsSchema = z.object({
  names: z
    .array(z.string().trim().min(1).max(LIMITS.length))
    .min(1)
    .max(LIMITS.perAdd),
  seenOn: dateKeySchema,
  always: z.boolean().optional(),
  storedOn: dateKeySchema.optional(),
  expiresOn: appDaySchema.optional(),
})

/**
 * The swaps someone's kitchen keeps for one recipe, the whole set, which
 * replaces what it kept: for each thing the recipe needs, by its match
 * (`insteadOf`), what they use instead. Empty removes them all. A need's
 * name isn't sent: it's taken from the recipe's own lines.
 */
export const saveSwapsSchema = z.object({
  swaps: z
    .array(
      z.object({
        insteadOf: z.string().trim().min(1).max(RECIPE_LIMITS.ingredientName),
        use: z.string().trim().min(1).max(LIMITS.length),
      }),
    )
    .max(RECIPE_LIMITS.ingredients),
})

/**
 * Things in the pantry someone says they still have, by id, on the day
 * `today`, the browser's. Up to all of them at once, for "Still have all".
 */
export const stillHaveSchema = z.object({
  ids: z.array(z.number().int().positive().max(MAX_ID)).min(1).max(LIMITS.kept),
  today: dateKeySchema,
})

// All of something's dates in the pantry: the day it was stored, and the
// day it expires. No `expiresOn` means it has none, so the browser never
// sends null
const pantryDatesSchema = z.object({
  storedOn: dateKeySchema,
  expiresOn: appDaySchema.optional(),
})

/**
 * A change to something in the pantry: whether it's always here, as salt
 * is, or its dates.
 */
export const pantryItemSchema = z.union([
  z.object({ always: z.boolean() }),
  pantryDatesSchema,
])

/**
 * Photos of a shop receipt for AI to read, top to bottom, with the same
 * rules as photos of a recipe.
 */
export const receiptPhotosSchema = photosSchema('Add a photo of the receipt.')
