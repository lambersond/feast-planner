import { failureMessage } from '@/utils/error-message'
import { listOf } from '@/utils/list-of'
import { saysWhy } from '@/utils/meal-plan-api'
import type { MealTime } from '@/utils/types'

/** The meals planned for one meal of one day. */
export function plannedFor<T extends MealTime>(
  meals: T[],
  { date, slot }: MealTime,
) {
  return meals.filter(meal => meal.date === date && meal.slot === slot)
}

/**
 * What's planned for the meal: whether the recipe is already, and the
 * titles of the others, which it would join.
 */
export function mealCompany(
  upcoming: (MealTime & { recipe: { id: number; title: string } })[],
  time: MealTime,
  recipeId: number,
) {
  const sharing = plannedFor(upcoming, time)
  const already = sharing.some(meal => meal.recipe.id === recipeId)
  const others = sharing
    .filter(meal => meal.recipe.id !== recipeId)
    .map(meal => meal.recipe.title)
  return { already, others }
}

// Such as "It joins Soup and Bread for this meal."
export function joinNote(already: boolean, others: string[]) {
  if (already) return 'It’s planned for this meal already.'
  if (others.length > 0) return `It joins ${listOf(others)} for this meal.`
  return 'Nothing else is planned for this meal yet.'
}

/**
 * What to say when planning a meal fails: the API's reason, that it's
 * offline, or `fallback`.
 */
export function planFailure(error: unknown, fallback: string) {
  return saysWhy(error) ? error.message : failureMessage(error, fallback)
}

/** A label in quotes, such as "“quick”". */
export const quoted = (label: string) => `“${label}”`

/** How many recipes, such as "1 recipe" or "12 recipes". */
export const recipesPhrase = (count: number) =>
  `${count} ${count === 1 ? 'recipe' : 'recipes'}`

/** Labels quoted and listed, such as "“main-dish” and “main dish”". */
export const labelsPhrase = (labels: string[]) =>
  listOf(labels.map(label => quoted(label)))
