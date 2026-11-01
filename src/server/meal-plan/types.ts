import type { MealSlot } from '@prisma/client'

export type PlannedMealInput = { recipeId: number; date: Date; slot: MealSlot }

export type MealPlanFailure = { error: 'NOT_FOUND'; message: string }
