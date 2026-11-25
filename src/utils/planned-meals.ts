import { mainDishOf } from './main-dish'
import { compareDishes, compareMealTimes } from './meal-schedule'
import type { HeldDays, MealDish, MealTime, UpcomingMeal } from './types'
import type { PlannedMeal, RecipeSummary } from '@/schemas/types'

/** The meal, cooked on the day `cookedOn`, or not cooked without one. */
export function cookedOnDay(meal: PlannedMeal, cookedOn?: string): PlannedMeal {
  const { id, recipeId, date, slot, main } = meal
  const changed: PlannedMeal = { id, recipeId, date, slot }
  if (main) changed.main = true
  if (cookedOn) changed.cookedOn = cookedOn
  return changed
}

/**
 * A plan's dishes with the one `id` marked its meal's main dish at `time`,
 * and the rest of that meal's dishes not, or none of them without an id, in
 * the order they're eaten, each meal's main dish first.
 */
export function withMainDish<T extends MealTime & MealDish>(
  dishes: T[],
  time: MealTime,
  id?: number,
): T[] {
  return dishes
    .map(dish => {
      if (compareMealTimes(dish, time) !== 0) return dish
      const main = dish.id === id
      return Boolean(dish.main) === main ? dish : { ...dish, main }
    })
    .toSorted(compareDishes)
}

/**
 * The meals with those added that aren't among them already, in the order
 * they're eaten, each meal's main dish first. One added as its meal's main
 * dish, as a main dish put back, takes the mark from the dish marked before.
 */
export function withMealsAdded(meals: PlannedMeal[], added: PlannedMeal[]) {
  const known = new Set(meals.map(meal => meal.id))
  const fresh = added.filter(meal => !known.has(meal.id))
  // Its meal's other dishes go unmarked, as the server leaves them
  let rest = meals
  for (const main of fresh.filter(meal => meal.main)) {
    rest = withMainDish(rest, main)
  }
  return [...rest, ...fresh].toSorted(compareDishes)
}

/** Whether a day is among those a list of meals holds. */
export const isHeld = (date: string, { from, to }: HeldDays) =>
  date >= from && (to === undefined || date <= to)

/**
 * The meals with `meal` where it is now, as once it's moved: among them in
 * the order they're eaten while its day is among those they hold, or gone
 * from them. Joining its meal as a side, it leaves that meal its main dish,
 * marked so, as the server marks it, though planned after it.
 */
export function withMealPlaced(
  meals: PlannedMeal[],
  meal: PlannedMeal,
  days: HeldDays,
) {
  const rest = meals.filter(held => held.id !== meal.id)
  if (!isHeld(meal.date, days)) return rest
  const main = meal.main
    ? undefined
    : mainDishOf(rest.filter(held => compareMealTimes(held, meal) === 0))
  const kept = main ? withMainDish(rest, meal, main.id) : rest
  return withMealsAdded(kept, [meal])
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
