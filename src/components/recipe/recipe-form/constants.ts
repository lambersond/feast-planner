import type { RecipePart } from '../utils/types'

/** The form's tabs, a part of the recipe each, in the order they show. */
export const PARTS: readonly RecipePart[] = ['details', 'ingredients', 'steps']

/** What each tab says. */
export const PART_LABELS: Readonly<Record<RecipePart, string>> = {
  details: 'Details',
  ingredients: 'Ingredients',
  steps: 'Steps',
}
