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

export const planMealsSchema = z.object({
  meals: z
    .array(mealAssignmentSchema)
    .min(1, 'Pick at least one meal')
    .max(MAX_MEALS, `Plan up to ${MAX_MEALS} meals at a time`),
})

/** A meal on someone's plan, as the API returns it. */
export type PlannedMeal = MealAssignment & { id: number }

/** A recipe someone had lately: the day they last had it, and how often. */
export type RecentMeal = { recipeId: number; lastHad: string; times: number }
