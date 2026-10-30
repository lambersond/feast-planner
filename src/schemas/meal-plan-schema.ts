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
export type PlannedMeal = MealAssignment & {
  id: number
  /** The day it was cooked, once it has been, which takes it off the plan. */
  cookedOn?: string
}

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

/**
 * A meal that was cooked, with its recipe's title, so it stays in history by
 * name once its recipe is out of sight, as when whoever it came from has
 * left the household with it.
 */
export type CookedMeal = PlannedMeal & { title: string }

/** Meals someone cooked, the latest first, and whether they cooked earlier ones. */
export type CookedMeals = { meals: CookedMeal[]; earlier: boolean }

/** A recipe someone had lately: the day they last had it, and how often. */
export type RecentMeal = { recipeId: number; lastHad: string; times: number }
