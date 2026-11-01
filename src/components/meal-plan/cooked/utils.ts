import { MEAL_SLOTS } from '@/constants'
import {
  dayName,
  daysBetween,
  mealCount,
  shortDate,
  toDateKey,
} from '@/utils/meal-schedule'
import type { CookedDish } from './types'
import type { CookedMeal, RecipeSummary } from '@/schemas/types'

const titleOf = (dish: CookedDish) => dish.recipe?.title ?? dish.title

/** The meals marked cooked, each with its recipe while it's in the library. */
export function cookedDishes(
  meals: CookedMeal[],
  recipes: RecipeSummary[],
): CookedDish[] {
  const byId = new Map(recipes.map(recipe => [recipe.id, recipe]))
  // What was cooked stays, by name, once its recipe is out of sight
  return meals.flatMap(meal =>
    meal.cookedOn
      ? [{ ...meal, recipe: byId.get(meal.recipeId), cookedOn: meal.cookedOn }]
      : [],
  )
}

/** What was cooked, day by day, in the order the days first come. */
export function byCookedDay(dishes: CookedDish[]) {
  const days = [...new Set(dishes.map(dish => dish.cookedOn))]
  return days.map(date => ({
    date,
    dishes: dishes.filter(dish => dish.cookedOn === date),
  }))
}

/**
 * A day's meals, the latest first, each with what was cooked for it. Meals
 * with nothing cooked are left out.
 */
export function mealsOfDay(dishes: CookedDish[]) {
  return MEAL_SLOTS.toReversed().flatMap(slot => {
    const meal = dishes.filter(dish => dish.slot === slot)
    return meal.length > 0 ? [{ slot, dishes: meal }] : []
  })
}

/**
 * How many meals were cooked from `since` on, such as "3 meals cooked since
 * Jul 17". The dishes of one meal count once.
 */
export function cookedSummary(dishes: CookedDish[], since: string) {
  const meals = new Set(dishes.map(dish => `${dish.cookedOn} ${dish.slot}`))
  return `${mealCount(meals.size)} cooked since ${shortDate(since)}`
}

// Such as "Yesterday" or "Friday", then the date once it's a week back
export function cookedDay(date: string, now: Date) {
  const days = daysBetween(date, toDateKey(now))
  if (days === 1) return 'Yesterday'
  return days < 7
    ? dayName(date, now)
    : `${dayName(date, now)}, ${shortDate(date)}`
}

/** The recipes cooked most often, if any were cooked more than once. */
function mostCooked(dishes: CookedDish[]) {
  const counts = new Map<number, { title: string; times: number }>()
  for (const dish of dishes) {
    const seen = counts.get(dish.recipeId)
    counts.set(dish.recipeId, {
      title: titleOf(dish),
      times: (seen?.times ?? 0) + 1,
    })
  }
  return [...counts.values()]
    .filter(({ times }) => times > 1)
    .toSorted((a, b) => b.times - a.times || a.title.localeCompare(b.title))
    .slice(0, 3)
}

/**
 * The recipes cooked most often, such as "Chili ×3 · Tacos ×2", or
 * undefined when none were cooked more than once.
 */
export function mostCookedLabel(dishes: CookedDish[]) {
  const favorites = mostCooked(dishes)
  if (favorites.length === 0) return
  return favorites.map(({ title, times }) => `${title} ×${times}`).join(' · ')
}
