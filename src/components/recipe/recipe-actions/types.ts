import type { RecipeDetail } from '@/schemas/types'

export type MoreMenuProps = {
  recipe: RecipeDetail
  isAuthor: boolean
  /** While a photo added on the page is saved, for the form to have it. */
  editDisabled: boolean
  onCopy: VoidFunction
  onEdit: VoidFunction
  onDelete: VoidFunction
}
