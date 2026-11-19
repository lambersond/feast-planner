import { useState } from 'react'
import { Alert, Button, Modal, ModalFooter } from '@/components/common'
import { useModals } from '@/hooks/use-modals'
import { errorMessage } from '@/utils/error-message'
import type { ConfirmationModalProps } from './types'

export function ConfirmationModal({
  title = 'Are you sure?',
  message = 'This can’t be undone.',
  confirmLabel = 'Confirm',
  onConfirm,
  open = true,
}: Readonly<ConfirmationModalProps>) {
  const { closeModal } = useModals()
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<string>()

  const onClose = () => {
    if (!pending) closeModal('ConfirmationModal')
  }

  const handleConfirm = async () => {
    setPending(true)
    setFailure(undefined)
    try {
      await onConfirm()
      closeModal('ConfirmationModal')
    } catch (error) {
      setFailure(errorMessage(error, 'That didn’t work. Try again.'))
      setPending(false)
    }
  }

  return (
    <Modal title={title} isOpen={open} onClose={onClose}>
      <p className='text-text-primary'>{message}</p>
      {failure && (
        <Alert tone='error' className='mt-4'>
          {failure}
        </Alert>
      )}
      <ModalFooter>
        <Button
          variant='secondary'
          onClick={onClose}
          disabled={pending}
          autoFocus
        >
          Cancel
        </Button>
        <Button variant='danger' onClick={handleConfirm} loading={pending}>
          {confirmLabel}
        </Button>
      </ModalFooter>
    </Modal>
  )
}
