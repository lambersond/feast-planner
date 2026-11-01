import { findLink } from '@/utils/find-link'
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
