import type { RecipeSummary } from '@/schemas/types'

export type RecipeActionsMenuProps = {
  recipe: RecipeSummary
  /** Styles for the button that opens it, which differ on a photo. */
  className?: string
}
