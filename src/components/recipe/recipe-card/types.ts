import type { RecipeSummary } from '@/schemas/types'

export type RecipeCardProps = {
  recipe: RecipeSummary
  /** Such as "On your plan tomorrow", for a recipe that's coming up. */
  status?: string
  /**
   * Shows it only, without the menu to add, edit or delete it or the link
   * to open it, as while recipes are being selected.
   */
  readonly?: boolean
  /** Called when the card opens the recipe, e.g. to close a modal first. */
  onNavigate?: VoidFunction
  /** Load the photo straight away, for cards at the top of the page. */
  eager?: boolean
}
