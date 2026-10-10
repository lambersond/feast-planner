import 'server-only'
import { fromStoredDate, toStoredDate } from '../calendar-day'
import * as repository from './meal-plan-repository'
import type { MealSlot } from '@/constants'
import type {
  MealAssignment,
  PlannedMeal,
  RecentMeal,
} from '@/schemas/meal-plan-schema'
import type { MealSlot as StoredMealSlot } from '@prisma/client'

export type MealPlanFailure = { error: 'NOT_FOUND'; message: string }

const RECIPE_NOT_FOUND: MealPlanFailure = {
  error: 'NOT_FOUND',
  message: 'Some of those recipes aren’t in your recipes anymore.',
}

// How far back picking looks at what someone has had
const HISTORY_DAYS = 8 * 7
const DAY_MS = 86_400_000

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

/**
 * The recipes the user had in the weeks before the day `before`, each with
 * the day they last had it and how many times. Meals on the plan for days
 * that have passed count as had.
 */
export async function recentMeals(
  userId: number,
  before: string,
): Promise<RecentMeal[]> {
  const end = toStoredDate(before)
  const since = new Date(end.getTime() - HISTORY_DAYS * DAY_MS)
  const rows = await repository.groupMealsBetween(userId, since, end)
  return rows.flatMap(({ recipeId, _max, _count }) =>
    _max.date
      ? [{ recipeId, lastHad: fromStoredDate(_max.date), times: _count._all }]
      : [],
  )
}
