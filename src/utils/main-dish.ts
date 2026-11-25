import type { MealDish } from './types'

// The dish marked main comes before the rest
const rank = ({ main }: MealDish) => (main ? 0 : 1)

/**
 * Compares two dishes of one meal in the order it lists them: its main dish
 * first, then the rest in the order they were planned. A meal's main dish is
 * the one marked main, or with none marked, the one planned first.
 */
export const byMainFirst = (a: MealDish, b: MealDish) =>
  rank(a) - rank(b) || a.id - b.id

/** A meal's main dish, of its dishes. */
export const mainDishOf = <T extends MealDish>(dishes: readonly T[]) =>
  dishes.toSorted(byMainFirst).at(0)

/**
 * Whether a dish shows as the main dish of its meal, whose dishes are
 * `meal`: the meal has others, and it's its main dish.
 */
export const showsAsMain = (dish: MealDish, meal: readonly MealDish[]) =>
  meal.length > 1 && mainDishOf(meal)?.id === dish.id
