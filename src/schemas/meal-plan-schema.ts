import { z } from 'zod'
import { MAX_ID, MAX_MEALS, MEAL_SLOTS } from '@/constants'

export const mealSlotSchema = z.enum(MEAL_SLOTS)

/** A calendar day such as 2026-10-12, with no time or time zone. */
export const dateKeySchema = z.iso.date()

export const mealAssignmentSchema = z.object({
  recipeId: z.number().int().positive().max(MAX_ID),
  date: dateKeySchema,
  slot: mealSlotSchema,
})

/** Which recipe to have for which meal of which day. */
export type MealAssignment = z.infer<typeof mealAssignmentSchema>

/**
 * A recipe for a meal of a day, as its meal's main dish when `main`, as a
 * main dish taken off and put back is.
 */
const mealToPlanSchema = mealAssignmentSchema.extend({
  main: z.boolean().optional(),
})

/** A recipe to plan for a meal, and whether it's put back as its main dish. */
export type MealToPlan = z.infer<typeof mealToPlanSchema>

export const planMealsSchema = z
  .object({
    meals: z
      .array(mealToPlanSchema)
      .min(1, 'Pick at least one meal')
      .max(MAX_MEALS, `Plan up to ${MAX_MEALS} meals at a time`),
    // Putting back a dish just taken off, which nobody is told of again
    quiet: z.boolean().optional(),
  })
  // Adding dishes never changes a meal's main dish; only putting one back
  // as it was does
  .refine(({ meals, quiet }) => quiet || !meals.some(meal => meal.main), {
    message: 'Only a dish put back can be made a meal’s main dish',
    path: ['meals'],
  })

/**
 * The meal of a day to move a planned meal to. It goes as a side, unless
 * `main`, as when the main dish moved is moved back.
 */
const moveMealSchema = z.object({
  date: dateKeySchema,
  slot: mealSlotSchema,
  main: z.boolean().optional(),
})

/** Which meal of which day a planned meal moves to. */
export type MealMove = z.infer<typeof moveMealSchema>

/** Making a planned meal its meal's main dish, where it is. */
const makeMainSchema = z.object({
  main: z.literal(true),
  // Not a move as well
  date: z.never().optional(),
  slot: z.never().optional(),
})

/** What changes about a planned meal: where it is, or that it's its meal's main dish. */
export const changeMealSchema = z.union([moveMealSchema, makeMainSchema])

export const cookMealsSchema = z.object({
  ids: z
    .array(z.number().int().positive().max(MAX_ID))
    .min(1, 'Say which meals')
    .max(MAX_MEALS, `Mark up to ${MAX_MEALS} meals at a time`),
  cooked: z.boolean(),
  // The browser's day, which is when they were cooked, or for meals of
  // days before it, the day each was planned
  today: dateKeySchema,
})
