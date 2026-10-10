import type { ModalProps } from '../types'
import type { ImportedRecipe } from '@/components/recipe/recipe-import'
import type { RecipeDetail, RecipeSummary } from '@/schemas/recipe-schema'

export interface RecipeModalProps extends Omit<ModalProps, 'onClose'> {
  /** The recipe to edit. Without one, the modal imports a new recipe. */
  recipe?: RecipeSummary | RecipeDetail
  /** A recipe already imported, such as from the bookmarklet, to review. */
  imported?: ImportedRecipe
  onSaved?: (recipe: RecipeDetail) => void
}
