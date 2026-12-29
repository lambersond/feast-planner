import type { RecipeInput } from '@/schemas/recipe-schema'
import type { ShrunkPhoto } from '@/utils/types'

/**
 * A photo picked for a recipe, with its address once Feast Planner keeps it,
 * so trying again doesn't send it twice.
 */
export type PickedPhoto = ShrunkPhoto & { url?: string }

/** A part of a recipe, as its form groups its fields. */
export type RecipePart = 'details' | 'ingredients' | 'steps'

/** A note from reading a recipe, with the part of the recipe it's about. */
export type RecipeWarning = { part: RecipePart; text: string }

/**
 * A recipe as Feast Planner's server sends it, from an import or a saved
 * draft. Its warnings are only words, as drafts keep them and as pages
 * still open on an older version expect them.
 */
export type ServerImportedRecipe = {
  recipe: RecipeInput
  warnings: string[]
  found: boolean
}
