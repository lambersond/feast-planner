import type { RecipeSummary } from '@/schemas/types'

export type RecipeRowProps = {
  recipe: RecipeSummary
  /** Such as "On your plan tomorrow", for a recipe that's coming up. */
  status?: string
  /**
   * Shows it only, without the menu to add, edit or delete it or the link
   * to open it, as while recipes are being selected.
   */
  readonly?: boolean
  /** Load the photo straight away, for rows at the top of the page. */
  eager?: boolean
}
