import { ChooseAction } from './choose-action'
import { PickLabels } from './pick-labels'
import { RelabelSummary } from './relabel-summary'
import { useEditLabels } from './use-edit-labels'
import { alphabetical, otherLabels } from './utils'
import { Modal } from '@/components/common'
import { useModals } from '@/hooks/use-modals'
import type { EditLabelsModalProps } from './types'

/**
 * Edit labels: changes one or more labels to another, one there is or a new
 * one, or removes them, on every recipe the person can edit, in steps:
 * picking them, what to do, and a summary of how many recipes change, to
 * confirm. It closes once they're changed, saying so with `onChanged`.
 */
export function EditLabelsModal({
  labels,
  onChanged,
  open = true,
}: Readonly<EditLabelsModalProps>) {
  const { closeModal } = useModals()
  const edit = useEditLabels((change, counts) => {
    onChanged(change, counts)
    closeModal('EditLabelsModal')
  })
  const { relabel } = edit
  const sorted = alphabetical(labels)

  // Not while the change is being made, so the dialog is there to say if it
  // couldn't be
  const onClose = () => {
    if (!relabel.saving) closeModal('EditLabelsModal')
  }

  return (
    <Modal
      title='Edit labels'
      isOpen={open}
      onClose={onClose}
      // A stray click shouldn't lose the labels picked
      closeOnBackdropClick={false}
    >
      {edit.step === 'pick' && (
        <PickLabels
          labels={sorted}
          picked={edit.picked}
          problem={edit.problem}
          onToggle={edit.toggle}
          onNext={edit.next}
          onCancel={onClose}
        />
      )}
      {edit.step === 'action' && (
        <ChooseAction
          picked={edit.picked}
          others={otherLabels(sorted, edit.picked)}
          action={edit.action}
          target={edit.target}
          problem={edit.problem}
          onAction={edit.choose}
          onTarget={edit.type}
          onNext={edit.next}
          onBack={edit.back}
        />
      )}
      {relabel.change && (
        <RelabelSummary
          change={relabel.change}
          preview={relabel.preview}
          saving={relabel.saving}
          failure={relabel.failure}
          onRetry={relabel.retry}
          onConfirm={relabel.confirm}
          onBack={edit.back}
          onCancel={onClose}
        />
      )}
    </Modal>
  )
}
