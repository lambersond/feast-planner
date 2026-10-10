import type { RecipeInput } from '@/schemas/recipe-schema'

export type ImportedRecipe = {
  recipe: RecipeInput
  warnings: string[]
  /** False when the page had no recipe details, only a title and photo. */
  found: boolean
}

export type RecipeImportProps = {
  onImported: (result: ImportedRecipe) => void
  /** Continue without importing, keeping the link that was entered. */
  onManual: (url: string) => void
  /** Called when a link here goes to another page, so a modal can close. */
  onLeave?: () => void
}
