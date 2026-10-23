import type { RecipeInput } from '@/schemas/recipe-schema'
import type { ShrunkPhoto } from '@/utils/shrink-photo'

export type ImportedRecipe = {
  recipe: RecipeInput
  warnings: string[]
  /** False when the page had no recipe details, only a title and photo. */
  found: boolean
}

export type RecipeImportProps = {
  /**
   * With the photos it was read from, when it was read from photos. They're
   * kept in the browser only, to offer as the recipe's photo.
   */
  onImported: (result: ImportedRecipe, photosRead?: ShrunkPhoto[]) => void
  /** Continue without importing, keeping the link that was entered. */
  onManual: (url: string) => void
  /** Called when a link here goes to another page, so a modal can close. */
  onLeave?: () => void
}
