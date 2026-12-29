import { findLink } from '@/utils/find-link'
import type { Draft } from './types'
import type { RecipeInput } from '@/schemas/recipe-schema'
import type { RecipeDetail, RecipeSummary } from '@/schemas/types'

export function isDetail(
  recipe: RecipeSummary | RecipeDetail,
): recipe is RecipeDetail {
  return 'ingredients' in recipe && 'steps' in recipe
}

// Ready to type into: one row each for the first ingredient and step, which
// are left out on saving if they're still empty
export function emptyRecipe(url: string): RecipeInput {
  return {
    title: '',
    description: '',
    sourceUrl: findLink(url) ?? '',
    sourceName: '',
    imageUrl: '',
    prepTime: 0,
    cookTime: 0,
    totalTime: 0,
    servings: 0,
    calories: 0,
    tags: [],
    ingredients: [{ quantity: '', name: '' }],
    steps: [{ text: '' }],
    public: false,
  }
}

/**
 * What the review of a new recipe says, by where the recipe came from. Only
 * an answer in our prompt's format, or a recipe the assistant sent in a
 * link, is said to be what the person's assistant wrote.
 */
export function draftSubtitle({
  manual,
  readFrom,
}: Pick<Draft, 'manual' | 'readFrom'>) {
  if (manual) return 'Fill in what you need. You can change it any time.'
  if (readFrom === 'assistant') {
    return 'Check what your assistant wrote and fix anything that’s off.'
  }
  if (readFrom === 'text') {
    return 'Check what was read and fix anything that’s off.'
  }
  return 'Check what was imported and fix anything that’s off.'
}
