import 'server-only'
import * as repository from './meal-plan-repository'
import type { MealSlot } from '@/constants'
import type { MealAssignment, PlannedMeal } from '@/schemas/meal-plan-schema'
import type { MealSlot as StoredMealSlot } from '@prisma/client'

export type MealPlanFailure = { error: 'NOT_FOUND'; message: string }

const RECIPE_NOT_FOUND: MealPlanFailure = {
  error: 'NOT_FOUND',
  message: 'Some of those recipes aren’t in your recipes anymore.',
}

// The database keeps the day as a date with no time zone, which Prisma reads
// and writes as midnight UTC
const toStoredDate = (date: string) => new Date(`${date}T00:00:00.000Z`)
const fromStoredDate = (date: Date) => date.toISOString().slice(0, 10)

const toStoredSlot = (slot: MealSlot) => slot.toUpperCase() as StoredMealSlot
const fromStoredSlot = (slot: StoredMealSlot) => slot.toLowerCase() as MealSlot

function toPlannedMeal(row: repository.PlannedMealRow): PlannedMeal {
  return {
    id: row.id,
    recipeId: row.recipeId,
    date: fromStoredDate(row.date),
    slot: fromStoredSlot(row.slot),
  }
}

/** The user's planned meals from the day `from` on, in the order they're eaten. */
export async function listPlannedMeals(userId: number, from: string) {
  const rows = await repository.findPlannedMeals(userId, toStoredDate(from))
  return rows.map(row => toPlannedMeal(row))
}

/**
 * Adds meals to the user's plan, as long as they've saved every recipe. A
 * recipe already planned for that meal stays as it is.
 */
export async function planMeals(
  userId: number,
  meals: MealAssignment[],
): Promise<PlannedMeal[] | MealPlanFailure> {
  const ids = [...new Set(meals.map(meal => meal.recipeId))]
  const saved = await repository.findSavedRecipeIds(userId, ids)
  if (ids.some(id => !saved.has(id))) return RECIPE_NOT_FOUND

  const rows = await repository.createPlannedMeals(
    userId,
    meals.map(({ recipeId, date, slot }) => ({
      recipeId,
      date: toStoredDate(date),
      slot: toStoredSlot(slot),
    })),
  )
  return rows.map(row => toPlannedMeal(row))
}

/** Takes a meal off the user's plan. False when it isn't on their plan. */
export async function removePlannedMeal(userId: number, id: number) {
  return (await repository.deletePlannedMeal(userId, id)) > 0
}
