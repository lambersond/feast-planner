import 'server-only'
import { fromStoredDate, toStoredDate } from '../calendar-day'
import { changePlan } from '../household/plan-scope'
import { libraryRecipeIds, visibleRecipeIds } from '../recipe/recipe-access'
import * as repository from './meal-plan-repository'
import type { MealPlanFailure } from './types'
import type { PlanScope } from '../household/types'
import type { MealSlot } from '@/constants'
import type { MealAssignment } from '@/schemas/meal-plan-schema'
import type { CookedMeals, PlannedMeal, RecentMeal } from '@/schemas/types'
import type { MealSlot as StoredMealSlot } from '@prisma/client'

const RECIPE_NOT_FOUND: MealPlanFailure = {
  error: 'NOT_FOUND',
  message: 'Some of those recipes aren’t in your recipes anymore.',
}
const HOUSEHOLD_CHANGED: MealPlanFailure = {
  error: 'NOT_FOUND',
  message: 'Your household changed just then. Try again.',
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
 * The plan's meals from the day `from` on, or up to the day `to`, in the
 * order they're eaten, with the ones cooked already.
 */
export async function listPlannedMeals(
  scope: PlanScope,
  from: string,
  to?: string,
) {
  const rows = await repository.findPlannedMeals(
    scope,
    toStoredDate(from),
    to === undefined ? undefined : toStoredDate(to),
  )
  return rows.map(row => toPlannedMeal(row))
}

/**
 * The plan's meals cooked from the day `since` to `until`, the latest
 * first, by name, and whether any were cooked before.
 */
export async function cookedMeals(
  scope: PlanScope,
  since: string,
  until: string,
): Promise<CookedMeals> {
  const [rows, earlier] = await Promise.all([
    repository.findCookedMeals(scope, toStoredDate(since), toStoredDate(until)),
    repository.hasCookedBefore(scope, toStoredDate(since)),
  ])
  const meals = rows.map(row => ({
    ...toPlannedMeal(row),
    title: row.recipe.title,
  }))
  return { meals, earlier }
}

/**
 * Adds meals to the plan, as long as the person adding them can see every
 * recipe: one public, or that they or someone in their household made or
 * saved. A recipe already planned for that meal stays as it is. Checked and
 * added in turn with changes to their household, so a recipe someone takes
 * with them as they leave can't go on a plan once it's been cleared of it.
 */
export async function planMeals(
  scope: PlanScope,
  meals: MealAssignment[],
): Promise<PlannedMeal[] | MealPlanFailure> {
  const ids = [...new Set(meals.map(meal => meal.recipeId))]
  const added = await changePlan(scope, async db => {
    const visible = await visibleRecipeIds(scope.userId, ids, db)
    if (ids.some(id => !visible.has(id))) return RECIPE_NOT_FOUND

    return repository.createPlannedMeals(
      scope,
      meals.map(({ recipeId, date, slot }) => ({
        recipeId,
        date: toStoredDate(date),
        slot: toStoredSlot(slot),
      })),
      db,
    )
  })
  if (!added) return HOUSEHOLD_CHANGED
  if ('error' in added) return added
  return added.map(row => toPlannedMeal(row))
}

/** Takes a meal off the plan. False when it isn't on it. */
export async function removePlannedMeal(scope: PlanScope, id: number) {
  return (await repository.deletePlannedMeal(scope, id)) > 0
}

/**
 * The meals by the day each counts as cooked when marked cooked on `today`:
 * the day it was planned, when that's passed, as when someone marks the
 * meals they forgot to, so it's had when it was; today otherwise, for a
 * meal cooked on its day or ahead of it.
 */
function byCookedDay(meals: { id: number; date: Date }[], today: Date) {
  const days = new Map<number, number[]>()
  for (const { id, date } of meals) {
    const day = Math.min(date.getTime(), today.getTime())
    days.set(day, [...(days.get(day) ?? []), id])
  }
  return [...days].map(([day, ids]) => ({ day: new Date(day), ids }))
}

/**
 * Marks the plan's meals cooked, on the day `today` or, for meals of days
 * before it, on the day each was planned, which takes them off the plan and
 * counts them as had; or back on the plan when there's no day. Only meals
 * made with recipes in the library of the plan's people change, as those
 * are the meals the app shows on it: one cooked with a recipe that went
 * with someone who left stays in the plan's history, by name, rather than
 * going back on the plan, where nobody could see or remove it and the
 * shopping list would read it. In turn with changes to their household, as
 * planning is. False when none of them are on the plan, or none can change.
 */
export async function setCooked(
  scope: PlanScope,
  ids: number[],
  today?: string,
) {
  const changed = await changePlan(scope, async db => {
    const meals = await repository.findMealRecipes(scope, ids, db)
    const recipeIds = [...new Set(meals.map(meal => meal.recipeId))]
    const had = await libraryRecipeIds(scope.userId, recipeIds, db)
    const seen = meals.filter(meal => had.has(meal.recipeId))
    if (seen.length === 0) return false

    const groups =
      today === undefined
        ? [{ day: undefined, ids: seen.map(meal => meal.id) }]
        : byCookedDay(seen, toStoredDate(today))
    // A day at a time, in the same turn as what's checked above
    let count = 0
    for (const { day, ids: cooked } of groups) {
      count += await repository.setCookedOn(scope, cooked, day, db)
    }
    return count > 0
  })
  return changed ?? false
}

/**
 * The recipes had on the plan in the weeks up to `today`, each with the day
 * it was last had and how many times. Meals count as had on the day they
 * were cooked. Meals planned for days that have passed count too, even if
 * nobody marked them cooked.
 */
export async function recentMeals(
  scope: PlanScope,
  today: string,
): Promise<RecentMeal[]> {
  const end = toStoredDate(today)
  const since = new Date(end.getTime() - HISTORY_DAYS * DAY_MS)
  const rows = await repository.findMealsHadBetween(scope, since, end)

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
