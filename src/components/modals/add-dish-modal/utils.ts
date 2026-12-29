import { listOf } from '@/utils/list-of'
import type { RecipeSummary } from '@/schemas/types'

/**
 * Whether a recipe's title or one of its tags has the words searched for,
 * in lower case.
 */
export function matches(recipe: RecipeSummary, words: string) {
  return (
    recipe.title.toLowerCase().includes(words) ||
    recipe.tags.some(tag => tag.toLowerCase().includes(words))
  )
}

/**
 * The recipes to offer, A to Z: the ones with the words searched for that
 * aren't in the meal already.
 */
export function findDishes(
  recipes: RecipeSummary[],
  inMeal: Set<number>,
  words: string,
) {
  return recipes
    .filter(recipe => !inMeal.has(recipe.id) && matches(recipe, words))
    .toSorted((a, b) => a.title.localeCompare(b.title))
}

// Such as "Tonight, with Soup and Bread", or just "Tonight" with nothing
// planned yet
export function mealWith(when: string, titles: string[]) {
  return titles.length > 0 ? `${when}, with ${listOf(titles)}` : when
}

// Why no recipes are offered
export function noDishesNote(query: string) {
  const words = query.trim()
  return words
    ? `None of your recipes match “${words}”.`
    : 'All your recipes are in this meal already.'
}
