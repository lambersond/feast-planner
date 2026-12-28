import type { RecipeWarning } from '../utils/types'
import type {
  RecipeData,
  RecipeFormInput,
  RecipeInput,
} from '@/schemas/recipe-schema'
import type { RecipeDetail } from '@/schemas/types'
import type { ShrunkPhoto } from '@/utils/types'
import type { UseFormReturn } from 'react-hook-form'

export type RecipeFormProps = {
  defaultValues: RecipeInput
  /** Set when editing a saved recipe. */
  recipeId?: number
  /**
   * How the person can change the saved recipe being edited: only its
   * maker makes it public or private.
   */
  editAs?: RecipeDetail['editAs']
  /** Whether the saved recipe was imported from a site, so stays private. */
  imported?: boolean
  /** Who shared the saved recipe, when it's a copy, which stays private. */
  sharedBy?: string
  /** Notes from the import, e.g. that no steps were found. */
  warnings?: RecipeWarning[]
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
  /**
   * Each ingredient needs an amount to be saved, as for a recipe written
   * with the person's AI assistant. "Salt, to taste" and the like count.
   */
  requireAmounts?: boolean
}

export type RecipeFormMethods = UseFormReturn<
  RecipeFormInput,
  unknown,
  RecipeData
>
