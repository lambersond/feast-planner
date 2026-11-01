import type { ModalProps } from '../types'
import type { ImportedRecipe } from '@/components/recipe/recipe-import'
import type { RecipeDetail, RecipeSummary } from '@/schemas/types'
import type { ShrunkPhoto } from '@/utils/types'

export interface RecipeModalProps extends Omit<ModalProps, 'onClose'> {
  /** The recipe to edit. Without one, the modal imports a new recipe. */
  recipe?: RecipeSummary | RecipeDetail
  /** A recipe already imported, such as from the bookmarklet, to review. */
  imported?: ImportedRecipe
  onSaved?: (recipe: RecipeDetail) => void
}

/** A new recipe being reviewed or written before it's saved. */
export type Draft = ImportedRecipe & {
  manual: boolean
  /**
   * The photos it was read from, to offer as its photo. Only ever held here,
   * so they go with the form: never saved, nor kept with a saved draft.
   */
  photosRead?: ShrunkPhoto[]
}
