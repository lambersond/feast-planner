import type { ModalProps } from '../types'
import type { RelabelData } from '@/schemas/recipe-schema'
import type { RelabelCounts } from '@/schemas/types'
import type { tagCounts } from '@/utils/pick-meals'

/** A label, and how many recipes in the library have it. */
export type LabelCount = ReturnType<typeof tagCounts>[number]

/** Called once labels are changed, with what was done and how many changed. */
export type OnRelabeled = (change: RelabelData, counts: RelabelCounts) => void

export type EditLabelsModalProps = Omit<ModalProps, 'onClose'> & {
  /** Every label in the person's library, with how many recipes have it. */
  labels: LabelCount[]
  onChanged: OnRelabeled
}

/** What to do with the labels picked: change them to one, or remove them. */
export type LabelAction = 'change' | 'remove'

/** The dialog's steps: picking labels, what to do, then the summary. */
export type EditLabelsStep = 'pick' | 'action' | 'summary'

/** What the change would do, from the server's dry run. */
export type RelabelPreview =
  | { status: 'loading' }
  | { status: 'ready'; counts: RelabelCounts }
  | { status: 'failed'; message: string }

export type PickLabelsProps = {
  /** Every label, A to Z. */
  labels: LabelCount[]
  picked: string[]
  /** Why it can't go on, such as nothing picked. */
  problem?: string
  onToggle: (label: string) => void
  onNext: VoidFunction
  onCancel: VoidFunction
}

export type LabelOptionProps = {
  label: LabelCount
  checked: boolean
  /** Whether it's the step's first control, which takes focus. */
  first: boolean
  onToggle: VoidFunction
}

export type ChooseActionProps = {
  picked: string[]
  /** The labels to suggest changing them to: the others, A to Z. */
  others: string[]
  action: LabelAction
  /** The label to change them to, as typed. */
  target: string
  /** Why it can't go on, such as no label to change them to. */
  problem?: string
  onAction: (action: LabelAction) => void
  onTarget: (target: string) => void
  onNext: VoidFunction
  onBack: VoidFunction
}

export type RelabelSummaryProps = {
  change: RelabelData
  preview: RelabelPreview
  saving: boolean
  /** Why the change couldn't be made, when it couldn't. */
  failure?: string
  onRetry: VoidFunction
  onConfirm: VoidFunction
  onBack: VoidFunction
  onCancel: VoidFunction
}
