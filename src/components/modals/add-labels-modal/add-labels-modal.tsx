import { AddSummary } from './add-summary'
import { LabelsToAdd } from './labels-to-add'
import { useAddLabels } from './use-add-labels'
import { Modal } from '@/components/common'
import { useModals } from '@/hooks/use-modals'
import type { AddLabelsModalProps } from './types'

/**
 * Add labels: adds one or more labels, ones there are or new ones, to the
 * recipes picked, in steps: the labels, then a summary of what adding them
 * does, to confirm. It closes once they're added, saying so with
 * `onAdded`.
 */
export function AddLabelsModal({
  recipeIds,
  labels,
  onAdded,
  open = true,
}: Readonly<AddLabelsModalProps>) {
  const { closeModal } = useModals()
  const adding = useAddLabels(recipeIds, (change, counts) => {
    onAdded(change, counts)
    closeModal('AddLabelsModal')
  })
  const { review } = adding

  // Not while they're being added, so the dialog is there to say if they
  // couldn't be
  const onClose = () => {
    if (!review.saving) closeModal('AddLabelsModal')
  }

  return (
    <Modal
      title='Add labels'
      isOpen={open}
      onClose={onClose}
      // A stray click shouldn't lose the labels entered
      closeOnBackdropClick={false}
    >
      {review.change ? (
        <AddSummary
          change={review.change}
          preview={review.preview}
          saving={review.saving}
          failure={review.failure}
          onRetry={review.retry}
          onConfirm={review.confirm}
          onBack={adding.back}
          onCancel={onClose}
        />
      ) : (
        <LabelsToAdd
          count={recipeIds.length}
          labels={labels}
          added={adding.added}
          problem={adding.problem}
          onChange={adding.change}
          onNext={adding.next}
          onCancel={onClose}
        />
      )}
    </Modal>
  )
}
