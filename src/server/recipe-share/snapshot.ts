import { recipeSchema } from '@/schemas/recipe-schema'
import type { Snapshot } from './types'
import type { RecipeDetail } from '@/schemas/types'

// What a link keeps, as recipeSchema checks it
const snapshotSchema = recipeSchema.omit({ imageUrl: true, public: true })

/** What a link keeps of a recipe as its page shows it now. */
export function snapshotOf(recipe: RecipeDetail): Snapshot {
  return {
    title: recipe.title,
    description: recipe.description,
    sourceUrl: recipe.sourceUrl,
    sourceName: recipe.sourceName,
    prepTime: recipe.prepTime,
    cookTime: recipe.cookTime,
    totalTime: recipe.totalTime,
    servings: recipe.servings,
    calories: recipe.calories ?? 0,
    tags: recipe.tags,
    ingredients: recipe.ingredients,
    steps: recipe.steps,
  }
}

/**
 * The recipe a link kept, checked as any recipe saved is, or undefined when
 * it can't be read as one, as after what a recipe holds has changed.
 */
export function recipeOf(snapshot: unknown): Snapshot | undefined {
  const parsed = snapshotSchema.safeParse(snapshot)
  return parsed.success ? parsed.data : undefined
}
