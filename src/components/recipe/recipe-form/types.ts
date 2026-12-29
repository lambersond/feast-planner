import type { RecipePart, RecipeWarning } from '../utils/types'
import type { SegmentedTabsHandle } from '@/components/common/segmented-tabs'
import type {
  RecipeData,
  RecipeFormInput,
  RecipeInput,
} from '@/schemas/recipe-schema'
import type { RecipeDetail } from '@/schemas/types'
import type { ShrunkPhoto } from '@/utils/types'
import type { ReactNode, Ref } from 'react'
import type { FieldPath, UseFormReturn, UseFormSetFocus } from 'react-hook-form'

export type RecipeFormProps = {
  defaultValues: RecipeInput
  /** Set when editing a saved recipe. */
  recipeId?: number
  /**
   * How the person can change the saved recipe being edited: only its
   * maker makes it public or private.
   */
  editAs?: NonNullable<RecipeDetail['editAs']>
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
  /**
   * Starts at the title on a computer, for a recipe written from scratch.
   * Otherwise, and on a phone or tablet, it starts at the Details tab.
   */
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

/** The field to show first for the errors found, and the part it's in. */
export type ErrorField = {
  part: RecipePart
  /** None for an error on a whole list. */
  name?: FieldPath<RecipeFormInput>
}

export type PartTabsOptions = {
  setFocus: UseFormSetFocus<RecipeFormInput>
  /** Whether it's a recipe written from scratch, which starts at its title. */
  focusTitle: boolean
}

export type PartTabsProps = {
  /** What the ids of the tabs and panels start with. */
  id: string
  chosen: RecipePart
  onChoose: (part: RecipePart) => void
  /** The tabs with a dot, in order. */
  toCheck: readonly RecipePart[]
  ref?: Ref<SegmentedTabsHandle>
}

export type PartPanelProps = {
  /** What the ids of the tabs and panels start with. */
  id: string
  part: RecipePart
  shown: boolean
  /** The notes from the import about this part. */
  notes: readonly string[]
  children: ReactNode
}

export type FormFooterProps = {
  /** Why the recipe wasn't saved. */
  saveError?: string
  onCancel?: VoidFunction
  cancelLabel: string
  saving: boolean
  /** Holds off saving while a photo just picked is got ready. */
  preparing: boolean
}
