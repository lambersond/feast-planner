import type { RecipeSummary } from '@/schemas/recipe-schema'

export type RecipeCardProps = {
  recipe: RecipeSummary
  readonly?: boolean
  /** Called when the card opens the recipe, e.g. to close a modal first. */
  onNavigate?: VoidFunction
}
