import { compareMealTimes } from './meal-schedule'
import type { UpcomingMeal } from './types'
import type { PlannedMeal, RecipeSummary } from '@/schemas/types'

const byTime = (a: PlannedMeal, b: PlannedMeal) =>
  compareMealTimes(a, b) || a.id - b.id

/** The meal, cooked on the day `cookedOn`, or not cooked without one. */
export function cookedOnDay(meal: PlannedMeal, cookedOn?: string): PlannedMeal {
  const { id, recipeId, date, slot } = meal
  return cookedOn
    ? { id, recipeId, date, slot, cookedOn }
    : { id, recipeId, date, slot }
}

/**
 * The meals with those added that aren't among them already, in the order
 * they're eaten.
 */
export function withMealsAdded(meals: PlannedMeal[], added: PlannedMeal[]) {
  const known = new Set(meals.map(meal => meal.id))
  return [...meals, ...added.filter(meal => !known.has(meal.id))].toSorted(
    byTime,
  )
}

/**
 * The meals with their recipes, in the order given. Meals whose recipe has
 * since been deleted drop out.
 */
export function withRecipes(
  meals: PlannedMeal[],
  recipes: RecipeSummary[],
): UpcomingMeal[] {
  const byId = new Map(recipes.map(recipe => [recipe.id, recipe]))
  return meals.flatMap(meal => {
    const recipe = byId.get(meal.recipeId)
    return recipe ? [{ ...meal, recipe }] : []
  })
}
