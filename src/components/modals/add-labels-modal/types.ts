import type { ChangePreview, ChangeReviewProps } from '../change-review'
import type { ModalProps } from '../types'
import type { AddLabelsData } from '@/schemas/recipe-schema'
import type { AddLabelsCounts } from '@/schemas/types'

/** Called once labels are added, with what was added and how many changed. */
export type OnLabelsAdded = (
  change: AddLabelsData,
  counts: AddLabelsCounts,
) => void

export type AddLabelsModalProps = Omit<ModalProps, 'onClose'> & {
  /** The recipes to add them to, by id. */
  recipeIds: number[]
  /** Every label in the library, A to Z, to suggest. */
  labels: string[]
  onAdded: OnLabelsAdded
}

export type LabelsToAddProps = {
  /** How many recipes they're for. */
  count: number
  /** The labels to suggest. */
  labels: string[]
  /** The labels to add, as chips. */
  added: string[]
  /** Why it can't go on, such as no labels. */
  problem?: string
  onChange: (added: string[]) => void
  onNext: VoidFunction
  onCancel: VoidFunction
}

export type AddSummaryProps = Omit<
  ChangeReviewProps,
  'preview' | 'summary' | 'confirm'
> & {
  change: AddLabelsData
  preview: ChangePreview<AddLabelsCounts>
}
