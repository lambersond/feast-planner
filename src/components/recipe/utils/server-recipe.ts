import {
  NO_INGREDIENTS_IN_PHOTO,
  NO_INGREDIENTS_ON_PAGE,
  NO_STEPS_IN_PHOTO,
  NO_STEPS_ON_PAGE,
  SPLIT_WARNING,
} from '@/constants'
import type { RecipePart, RecipeWarning, ServerImportedRecipe } from './types'

// The server's warnings about one part of a recipe. Any other is about its
// details
const WARNING_PARTS = new Map<string, RecipePart>([
  [NO_INGREDIENTS_ON_PAGE, 'ingredients'],
  [NO_INGREDIENTS_IN_PHOTO, 'ingredients'],
  [NO_STEPS_ON_PAGE, 'steps'],
  [NO_STEPS_IN_PHOTO, 'steps'],
  [SPLIT_WARNING, 'steps'],
])

// Drafts saved before these warnings had curly apostrophes keep their
// straight ones, so they're compared as if curly
const partOf = (text: string) =>
  WARNING_PARTS.get(text.replaceAll("'", '’')) ?? 'details'

/**
 * A recipe Feast Planner's server sent, as from an import or a saved draft,
 * as the review opens it: each warning with the part of the recipe it's
 * about, in the words it came with.
 */
export function importedFromServer({
  recipe,
  warnings,
  found,
}: ServerImportedRecipe) {
  return {
    recipe,
    warnings: warnings.map((text): RecipeWarning => ({
      part: partOf(text),
      text,
    })),
    found,
  }
}
