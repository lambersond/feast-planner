import 'server-only'
import { fromStoredDate, toStoredDate } from '../calendar-day'
import * as repository from './meal-plan-repository'
import type { MealSlot } from '@/constants'
import type {
  CookedMeals,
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
    ...(row.cookedOn && { cookedOn: fromStoredDate(row.cookedOn) }),
  }
}

/**
 * The user's planned meals from the day `from` on, or up to the day `to`,
 * in the order they're eaten, with the ones they've cooked already.
 */
export async function listPlannedMeals(
  userId: number,
  from: string,
  to?: string,
) {
  const rows = await repository.findPlannedMeals(
    userId,
    toStoredDate(from),
    to === undefined ? undefined : toStoredDate(to),
  )
  return rows.map(row => toPlannedMeal(row))
}

/**
 * The meals the user cooked from the day `since` to `until`, the latest
 * first, and whether they cooked any before.
 */
export async function cookedMeals(
  userId: number,
  since: string,
  until: string,
): Promise<CookedMeals> {
  const [rows, earlier] = await Promise.all([
    repository.findCookedMeals(
      userId,
      toStoredDate(since),
      toStoredDate(until),
    ),
    repository.hasCookedBefore(userId, toStoredDate(since)),
  ])
  return { meals: rows.map(row => toPlannedMeal(row)), earlier }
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
 * Marks the user's planned meals cooked on the day `cookedOn`, which takes
 * them off the plan and counts them as had, or back on the plan when there's
 * no day. False when none of them are on their plan.
 */
export async function setCooked(
  userId: number,
  ids: number[],
  cookedOn?: string,
) {
  const day = cookedOn === undefined ? undefined : toStoredDate(cookedOn)
  return (await repository.setCookedOn(userId, ids, day)) > 0
}

/**
 * The recipes the user had in the weeks up to `today`, each with the day
 * they last had it and how many times. Meals count as had on the day they
 * were cooked. Meals planned for days that have passed count too, even if
 * nobody marked them cooked.
 */
export async function recentMeals(
  userId: number,
  today: string,
): Promise<RecentMeal[]> {
  const end = toStoredDate(today)
  const since = new Date(end.getTime() - HISTORY_DAYS * DAY_MS)
  const rows = await repository.findMealsHadBetween(userId, since, end)

  const had = new Map<number, RecentMeal>()
  for (const { recipeId, date, cookedOn } of rows) {
    const day = fromStoredDate(cookedOn ?? date)
    const seen = had.get(recipeId)
    if (seen) {
      seen.times++
      if (day > seen.lastHad) seen.lastHad = day
    } else {
      had.set(recipeId, { recipeId, lastHad: day, times: 1 })
    }
  }
  return [...had.values()]
}
