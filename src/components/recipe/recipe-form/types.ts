import type {
  RecipeData,
  RecipeDetail,
  RecipeInput,
} from '@/schemas/recipe-schema'
import type { UseFormReturn } from 'react-hook-form'

export type RecipeFormProps = {
  defaultValues: RecipeInput
  /** Set when editing a saved recipe. */
  recipeId?: number
  /** Notes from the import, e.g. that no steps were found. */
  warnings?: string[]
  onSaved: (recipe: RecipeDetail) => void
  onCancel?: VoidFunction
  cancelLabel?: string
}

export type RecipeFormMethods = UseFormReturn<RecipeInput, unknown, RecipeData>
