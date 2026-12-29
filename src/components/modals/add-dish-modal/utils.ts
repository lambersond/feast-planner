import { listOf } from '@/utils/list-of'
import { byName } from '@/utils/pantry-items'
import {
  expiredPhrase,
  namesAtStart,
  namesPhrase,
} from '@/utils/pantry-messages'
import type {
  DatedThing,
  Suggestion,
} from '@/components/pantry-suggestions/types'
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

// What a recipe uses that's past its date, by the pantry's names, as
// "Spinach expired yesterday", or "Spinach and feta are past their date"
// when they expired on different days
function pastPart(past: DatedThing[], today: string) {
  const names = namesAtStart(past.map(({ name }) => name))
  const days = new Set(past.map(({ expiresOn }) => expiresOn))
  return days.size === 1
    ? `${names} ${expiredPhrase(past[0].expiresOn, today)}`
    : `${names} are past their date`
}

/**
 * What From your pantry says of a recipe on `today`: how much of what it
 * needs is at home; what's missing, as the list names it, A to Z; and what
 * it uses that's past its date, as the pantry names it. Such as "All 6 at
 * home", or "7 of 9 at home · Missing dried oregano and lemon juice ·
 * Spinach expired yesterday". "1 of 1 at home" for the one thing it needs.
 */
export function pantryNote(
  { needed, atHome, missing, past }: Suggestion,
  today: string,
) {
  const parts = [
    missing.length === 0 && needed > 1
      ? `All ${needed} at home`
      : `${atHome} of ${needed} at home`,
  ]
  if (missing.length > 0) {
    parts.push(
      `Missing ${namesPhrase(missing.toSorted(byName).map(({ name }) => name))}`,
    )
  }
  if (past.length > 0) parts.push(pastPart(past, today))
  return parts.join(' · ')
}
