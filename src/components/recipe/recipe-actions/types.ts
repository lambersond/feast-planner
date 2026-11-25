import type { RecipeDetail } from '@/schemas/types'
import type { ReactNode } from 'react'

export type RecipeActionsProps = {
  recipe: RecipeDetail
  /** Whether the person made it, so can delete it and see if it's public. */
  isAuthor: boolean
  /**
   * What else can be done with it where it's shown, first, on a line of its
   * own on phones, such as making it a meal's main dish.
   */
  children?: ReactNode
}

export type MoreMenuProps = {
  recipe: RecipeDetail
  /** Whether the person made it, so can delete it and see if it's public. */
  isAuthor: boolean
  /** Whether they can edit it: theirs, or made by someone in their household. */
  canEdit: boolean
  /** Whether they can share a copy: they made it, or saved it public. */
  canShare: boolean
  /** Why it can't be public, if it can't, told with "Imported" instead. */
  staysPrivate?: string
  /** While a photo added on the page is saved, for the form to have it. */
  editDisabled: boolean
  onCopy: VoidFunction
  onShare: VoidFunction
  /** Prints it, asking first which way to cook it when it gives several. */
  onPrint: VoidFunction
  onEdit: VoidFunction
  onDelete: VoidFunction
}
