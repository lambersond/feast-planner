import type { ModalProps } from '../types'
import type { RecipeDetail, RecipeSummary } from '@/schemas/recipe-schema'

export interface RecipeModalProps extends Omit<ModalProps, 'onClose'> {
  /** The recipe to edit. Without one, the modal imports a new recipe. */
  recipe?: RecipeSummary | RecipeDetail
  onSaved?: (recipe: RecipeDetail) => void
}
