import type { RecipeDetail } from '@/schemas/types'
import type { ShrunkPhoto } from '@/utils/types'

/** What a list holds, like "ingredient" and "ingredients". */
export type ListNoun = { one: string; many: string }

/**
 * What the last rows added were, or why some weren't. `key` changes with
 * each add, so saying the same again is still announced.
 */
export type ListStatus = { message: string; key: number }

export type ListActionsProps = {
  /** What the list holds, which names its buttons for screen readers. */
  noun: ListNoun
  /** The button that adds one row, like "Add ingredient". */
  addLabel: string
  onAdd: VoidFunction
  /** What to type in the box for several, like "One ingredient per line". */
  severalLabel: string
  severalPlaceholder: string
  /** Adds the rows typed or pasted in, returning how many were added. */
  onAddSeveral: (text: string) => number
  status: ListStatus
}

export type SeveralPanelProps = {
  /** What the list holds, like "ingredients". */
  many: string
  label: string
  placeholder: string
  onAdd: (text: string) => void
  onCancel: VoidFunction
}

export type SplitStepProps = {
  index: number
  onSplit: VoidFunction
}

export type NumberFieldProps = {
  name: 'prepTime' | 'cookTime' | 'totalTime' | 'servings' | 'calories'
  label: string
}

export type PublicFieldProps = {
  /** Set when editing a saved recipe, so it isn't counted among the others. */
  recipeId?: number
} & Pick<RecipeDetail, 'editAs' | 'imported' | 'sharedBy'>

export type PhotosReadProps = {
  /** The photos the recipe was read from, in the order they were read. */
  photos: readonly ShrunkPhoto[]
  onChoose: (photo: ShrunkPhoto) => void
  disabled?: boolean
}

export type PhotoFieldProps = {
  /** A photo picked here, shown as it is. It's sent when the recipe's saved. */
  picked?: ShrunkPhoto
  /**
   * The photos the recipe was read from, offered while it has no photo. They
   * stay in the browser unless one is picked and the recipe's saved.
   */
  photosRead?: readonly ShrunkPhoto[]
  onPick: (photo: ShrunkPhoto) => void
  /** Called as the photo's removed, so one picked isn't sent after all. */
  onRemove: VoidFunction
  /** Called as a photo picked starts and stops being got ready. */
  onPreparing: (preparing: boolean) => void
  /** Why the photo picked wasn't added when the recipe was saved. */
  uploadError?: string
  /** While the recipe's saving, so the photo can't change as it's sent. */
  disabled?: boolean
}
