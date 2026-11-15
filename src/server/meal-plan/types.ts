import type { MealSlot } from '@prisma/client'

export type PlannedMealInput = { recipeId: number; date: Date; slot: MealSlot }

export type MealPlanFailure = {
  /** NOT_FOUND for a meal or recipe that isn't there, ALREADY_PLANNED for a clash. */
  error: 'NOT_FOUND' | 'ALREADY_PLANNED'
  message: string
}
