import type { RecipeData, RecipeInput } from '@/schemas/recipe-schema'
import type { RecipeDetail } from '@/schemas/types'
import type { ShrunkPhoto } from '@/utils/types'
import type { UseFormReturn } from 'react-hook-form'

export type RecipeFormProps = {
  defaultValues: RecipeInput
  /** Set when editing a saved recipe. */
  recipeId?: number
  /** Notes from the import, e.g. that no steps were found. */
  warnings?: string[]
  /**
   * The photos the recipe was read from, offered as its photo. Kept in the
   * browser only: one's sent only once it's picked and the recipe's saved.
   */
  photosRead?: readonly ShrunkPhoto[]
  onSaved: (recipe: RecipeDetail) => void
  onCancel?: VoidFunction
  cancelLabel?: string
  /** Starts at the title, for a recipe written from scratch. */
  focusTitle?: boolean
}

export type RecipeFormMethods = UseFormReturn<RecipeInput, unknown, RecipeData>
